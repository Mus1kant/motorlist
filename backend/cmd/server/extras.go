package main

import (
	_ "embed"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

//go:embed extras.sql
var extrasDDL string

func extras(api *gin.RouterGroup) {
	api.GET("/documents", documents)
	api.POST("/documents", writeDocument)
	api.PUT("/documents/:id", writeDocument)
	api.DELETE("/documents/:id", writeDocument)
	api.GET("/profile", profile)
	api.PUT("/profile", profile)
	api.PUT("/password", password)
	api.GET("/avatar", picture)
	api.GET("/cars/:id/gallery", gallery)
	api.POST("/cars/:id/gallery", gallery)
	api.GET("/cars/:id/gallery/:photo", picture)
	api.DELETE("/cars/:id/gallery/:photo", gallery)
}

type document struct {
	ID, Version           int64
	VehicleID             *int64
	Kind, Number, Expires string
}

func documents(c *gin.Context) {
	docs := []document{}
	err := db.Raw(`SELECT d.id,d.version,d.kind,d.number,d.vehicle_id,to_char(d.expires,'YYYY-MM-DD') AS expires FROM registry.documents d
 LEFT JOIN registry.active_vehicles v ON v.id=d.vehicle_id AND v.user_id=d.owner
 WHERE d.owner=? AND (d.vehicle_id IS NULL OR v.id IS NOT NULL) ORDER BY d.expires,d.id`, c.GetInt64("uid")).Scan(&docs).Error
	if err != nil {
		fail(c, 500, "Не удалось получить документы")
		return
	}
	c.JSON(200, docs)
}
func saved(c *gin.Context, r *gorm.DB) {
	if r.Error != nil {
		fail(c, 500, "Не удалось сохранить изменения")
		return
	}
	if r.RowsAffected != 1 {
		fail(c, 409, "Данные изменились или недоступны. Обновите страницу")
		return
	}
	c.JSON(200, true)
}
func writeDocument(c *gin.Context) {
	uid := c.GetInt64("uid")
	var d document
	if c.ShouldBindJSON(&d) != nil {
		fail(c, 400, "Проверьте документ")
		return
	}
	if c.Request.Method == "DELETE" {
		saved(c, db.Exec("DELETE FROM registry.documents WHERE owner=? AND id=? AND version=?", uid, id(c), d.Version))
		return
	}
	d.Number = strings.TrimSpace(d.Number)
	_, err := time.Parse("2006-01-02", d.Expires)
	if err != nil || d.Expires < "1900-01-01" || d.Number == "" || utf8.RuneCountInString(d.Number) > 64 {
		fail(c, 400, "Проверьте номер и дату")
		return
	}
	switch d.Kind {
	case "Водительское удостоверение":
		d.VehicleID = nil
	case "ОСАГО", "КАСКО", "Техосмотр":
		if d.VehicleID == nil {
			fail(c, 400, "Выберите автомобиль")
			return
		}
	default:
		fail(c, 400, "Выберите документ")
		return
	}
	args := []any{d.Kind, d.Number, d.Expires, d.VehicleID, uid, d.VehicleID, d.VehicleID, uid}
	condition := " (?::bigint IS NULL OR EXISTS (SELECT 1 FROM registry.active_vehicles WHERE id=? AND user_id=?))"
	if c.Request.Method == "POST" {
		saved(c, db.Exec("INSERT INTO registry.documents(kind,number,expires,vehicle_id,owner) SELECT ?,?,?::date,?,? WHERE"+condition, args...))
	} else {
		saved(c, db.Exec("UPDATE registry.documents SET kind=?,number=?,expires=?,vehicle_id=?,version=version+1 WHERE owner=? AND"+condition+" AND id=? AND version=?", append(args, id(c), d.Version)...))
	}
}

func profile(c *gin.Context) {
	uid := c.GetInt64("uid")
	if c.Request.Method == "PUT" {
		if c.Request.ParseMultipartForm(6<<20) != nil {
			fail(c, 400, "Проверьте форму и размер фото")
			return
		}
		name := strings.TrimSpace(c.PostForm("Name"))
		if utf8.RuneCountInString(name) > 60 {
			fail(c, 400, "Имя до 60 символов")
			return
		}
		q := "UPDATE registry.users SET display_name=?,dark=?"
		args := []any{name, c.PostForm("Dark") == "true"}
		if f, err := c.FormFile("photo"); err == nil {
			data, _ := readPhoto(c, f)
			if data == nil {
				return
			}
			q += ",avatar=?"
			args = append(args, data)
		} else if c.PostForm("remove") == "true" {
			q += ",avatar=NULL"
		}
		if db.Exec(q+" WHERE id=?", append(args, uid)...).Error != nil {
			fail(c, 500, "Ошибка сохранения")
			return
		}
	}
	var p struct {
		Name         string
		Dark, Avatar bool
	}
	if db.Raw("SELECT display_name AS name,dark,avatar IS NOT NULL AS avatar FROM registry.users WHERE id=?", uid).Scan(&p).RowsAffected != 1 {
		fail(c, 500, "Ошибка профиля")
		return
	}
	c.JSON(200, p)
}
func password(c *gin.Context) {
	var in struct{ Current, Next string }
	if c.ShouldBindJSON(&in) != nil || utf8.RuneCountInString(in.Next) < 12 || len(in.Next) > 72 || in.Next == in.Current || len(in.Current) > 72 {
		fail(c, 400, "Выберите другой пароль от 12 символов до 72 байт")
		return
	}
	uid := c.GetInt64("uid")
	k := "change:" + c.GetString("email")
	if limit.blocked(k) {
		fail(c, 429, "Попробуйте через 15 минут")
		return
	}
	var old string
	if db.Raw("SELECT password_hash FROM registry.users WHERE id=?", uid).Scan(&old).Error != nil || bcrypt.CompareHashAndPassword([]byte(old), []byte(in.Current)) != nil {
		fail(c, 400, "Неверный текущий пароль")
		return
	}
	next, err := bcrypt.GenerateFromPassword([]byte(in.Next), 12)
	token, _ := c.Cookie("garage")
	if err == nil {
		err = db.Transaction(func(tx *gorm.DB) error {
			if tx.Exec("UPDATE registry.users SET password_hash=? WHERE id=? AND password_hash=?", string(next), uid, old).RowsAffected != 1 {
				return gorm.ErrRecordNotFound
			}
			return tx.Exec("UPDATE registry.sessions SET revoked_at=now() WHERE user_id=? AND token_hash<>? AND revoked_at IS NULL", uid, hash(token)).Error
		})
	}
	if err != nil {
		fail(c, 500, "Не удалось изменить пароль")
		return
	}
	limit.Lock()
	delete(limit.times, k)
	limit.Unlock()
	c.JSON(200, true)
}

const ownGallery = " FROM registry.gallery g JOIN registry.active_vehicles v ON g.vehicle_id=v.id WHERE v.user_id=? AND v.id=?"

func picture(c *gin.Context) {
	uid := c.GetInt64("uid")
	query := db.Raw("SELECT avatar AS photo FROM registry.users WHERE id=?", uid)
	if c.Param("photo") != "" {
		pid, _ := strconv.ParseInt(c.Param("photo"), 10, 64)
		query = db.Raw("SELECT g.photo"+ownGallery+" AND g.id=?", uid, id(c), pid)
	}
	var row struct{ Photo []byte }
	if query.Scan(&row).RowsAffected != 1 || len(row.Photo) == 0 {
		fail(c, 404, "Фото недоступно")
		return
	}
	c.Data(200, http.DetectContentType(row.Photo), row.Photo)
}
func gallery(c *gin.Context) {
	uid := c.GetInt64("uid")
	switch c.Request.Method {
	case "POST":
		f, err := c.FormFile("photo")
		if err != nil {
			fail(c, 400, "Выберите фото до 5 МиБ")
			return
		}
		data, _ := readPhoto(c, f)
		if data == nil {
			return
		}
		saved(c, db.Exec("INSERT INTO registry.gallery(vehicle_id,photo) SELECT id,? FROM registry.active_vehicles WHERE id=? AND user_id=?", data, id(c), uid))
	case "DELETE":
		pid, _ := strconv.ParseInt(c.Param("photo"), 10, 64)
		saved(c, db.Exec("DELETE FROM registry.gallery g USING registry.active_vehicles v WHERE g.vehicle_id=v.id AND v.user_id=? AND v.id=? AND g.id=?", uid, id(c), pid))
	default:
		ids := []int64{}
		if db.Raw("SELECT g.id"+ownGallery+" ORDER BY g.id DESC", uid, id(c)).Scan(&ids).Error != nil {
			fail(c, 500, "Ошибка галереи")
			return
		}
		c.JSON(200, ids)
	}
}
