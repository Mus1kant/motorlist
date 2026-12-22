package main

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"log"
	"net/http"
	"net/mail"
	"os"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var db *gorm.DB
var folder = ".local/photos"
var secure = os.Getenv("HTTPS") == "1"

func fail(c *gin.Context, status int, msg string) { c.AbortWithStatusJSON(status, gin.H{"error": msg}) }
func key() string                                 { b := make([]byte, 16); rand.Read(b); return hex.EncodeToString(b) }
func hash(s string) []byte                        { d := sha256.Sum256([]byte(s)); return d[:] }

type user struct {
	ID           int64
	Email        string
	PasswordHash string `json:"-"`
}
type attempts struct {
	sync.Mutex
	times map[string][]time.Time
}

var limit = attempts{times: map[string][]time.Time{}}

func (l *attempts) blocked(k string) bool {
	l.Lock()
	defer l.Unlock()
	list := l.times[k]
	for len(list) > 0 && time.Since(list[0]) >= 15*time.Minute {
		list = list[1:]
	}
	if len(list) >= 5 {
		return true
	}
	l.times[k] = append(list, time.Now())
	return false
}

func auth(c *gin.Context) {
	var in struct{ Email, Password string }
	if c.ShouldBindJSON(&in) != nil {
		fail(c, 400, "Проверьте данные")
		return
	}
	email := strings.ToLower(strings.TrimSpace(in.Email))
	a, e := mail.ParseAddress(email)
	if e != nil || a.Address != email || len(email) > 254 {
		fail(c, 400, "Проверьте адрес электронной почты")
		return
	}
	var u user
	if c.FullPath() == "/api/register" {
		if utf8.RuneCountInString(in.Password) < 12 || len(in.Password) > 72 {
			fail(c, 400, "Пароль от 12 символов до 72 байт")
			return
		}
		pw, err := bcrypt.GenerateFromPassword([]byte(in.Password), 12)
		if err != nil {
			fail(c, 500, "Ошибка регистрации")
			return
		}
		res := db.Raw("INSERT INTO registry.users(email,password_hash) VALUES ( ?, ?) ON CONFLICT DO NOTHING RETURNING id,email", email, string(pw)).Scan(&u)
		if res.Error != nil {
			fail(c, 500, "Ошибка базы данных")
			return
		}
		if u.ID == 0 {
			fail(c, 409, "Адрес уже зарегистрирован")
			return
		}
	} else {
		k := email + "|" + c.ClientIP()
		if limit.blocked(k) {
			fail(c, 429, "Попробуйте снова через 15 минут")
			return
		}
		db.Raw("SELECT id,email,password_hash FROM registry.users WHERE email=?", email).Scan(&u)
		if u.ID == 0 || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(in.Password)) != nil {
			fail(c, 401, "Неверная почта или пароль")
			return
		}
		limit.Lock()
		delete(limit.times, k)
		limit.Unlock()
	}
	token := key() + key()
	if db.Exec("INSERT INTO registry.sessions(token_hash,user_id) VALUES ( ?, ?)", hash(token), u.ID).Error != nil {
		fail(c, 500, "Не удалось создать сессию")
		return
	}
	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie("garage", token, 86400, "/", "", secure, true)
	c.JSON(200, u)
}

func session(c *gin.Context) {
	t, _ := c.Cookie("garage")
	var u user
	if t != "" {
		db.Raw(`UPDATE registry.sessions s SET last_seen_at=statement_timestamp() FROM registry.users u
 WHERE s.user_id=u.id AND s.token_hash=? AND s.revoked_at IS NULL
 AND s.created_at>statement_timestamp()-interval '24 hours'
 AND s.last_seen_at>statement_timestamp()-interval '30 minutes'
 RETURNING u.id,u.email`, hash(t)).Scan(&u)
	}
	if u.ID == 0 {
		fail(c, 401, "Войдите в аккаунт")
		return
	}
	c.Set("uid", u.ID)
	c.Set("email", u.Email)
}

func router() *gin.Engine {
	r := gin.New()
	r.Use(gin.Recovery())
	r.SetTrustedProxies(nil)
	r.Static("/assets", "frontend/dist/assets")
	r.GET("/", func(c *gin.Context) { c.File("frontend/dist/index.html") })
	api := r.Group("/api", func(c *gin.Context) {
		c.Header("Cache-Control", "no-store")
		c.Header("X-Content-Type-Options", "nosniff")
		if c.Request.Method != "GET" && c.GetHeader("X-Garage") != "1" {
			fail(c, 403, "Запрос отклонён")
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 6<<20)
	})
	api.POST("/register", auth)
	api.POST("/login", auth)
	api.Use(session)
	api.GET("/me", func(c *gin.Context) { c.JSON(200, gin.H{"Email": c.GetString("email")}) })
	api.POST("/logout", func(c *gin.Context) {
		t, _ := c.Cookie("garage")
		if db.Exec("UPDATE registry.sessions SET revoked_at=now() WHERE token_hash=?", hash(t)).Error != nil {
			fail(c, 500, "Ошибка выхода")
			return
		}
		c.SetCookie("garage", "", -1, "/", "", secure, true)
		c.JSON(200, true)
	})
	extras(api)
	api.GET("/cars", list)
	api.GET("/journal", journal)
	api.GET("/readings", readings)
	api.POST("/cars/:id/journal", writeEntry)
	api.PUT("/cars/:id/journal/:record", writeEntry)
	api.DELETE("/cars/:id/journal/:record", writeEntry)
	api.GET("/cars/:id", one)
	api.GET("/cars/:id/photo", photo)
	api.POST("/cars", save)
	api.PUT("/cars/:id", save)
	api.DELETE("/cars/:id", remove)
	return r
}

func connect(url string) *gorm.DB {
	if url == "" {
		log.Fatal("DATABASE_URL required")
	}
	conn, err := gorm.Open(postgres.Open(url), &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
	if err != nil {
		log.Fatal("PostgreSQL unavailable")
	}
	return conn
}
func main() {
	gin.SetMode(gin.ReleaseMode)
	db = connect(os.Getenv("DATABASE_URL"))
	if err := db.Exec(journalDDL + "\n" + extrasDDL).Error; err != nil {
		log.Fatal("Cannot initialize journal: ", err)
	}
	if err := os.MkdirAll(folder, 0700); err != nil {
		log.Fatal(err)
	}
	addr := os.Getenv("LISTEN_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8086"
	}
	server := http.Server{Addr: addr, Handler: router(), ReadTimeout: 30 * time.Second, WriteTimeout: 30 * time.Second}
	log.Fatal(server.ListenAndServe())
}
