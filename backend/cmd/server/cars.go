package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"mime/multipart"
	"motorlist/backend"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"time"
)

type car struct {
	motorlist.Card        `gorm:"embedded"`
	ID, Version           int64
	Color, BodyType, Fuel string
	UpdatedAt             time.Time
	Photo                 bool
}

const selectCars = `SELECT v.*,p.vehicle_id IS NOT NULL AS photo FROM registry.active_vehicles v
 LEFT JOIN registry.vehicle_photos p ON p.vehicle_id=v.id WHERE v.user_id=?`

func list(c *gin.Context) {
	owner := c.GetInt64("uid")
	var cars []car
	if db.Raw(selectCars+" ORDER BY v.updated_at DESC,v.id DESC", owner).Scan(&cars).Error != nil {
		fail(c, 500, "Не удалось получить список")
		return
	}
	rows := make([]motorlist.Row, len(cars))
	byID := map[int64]int{}
	for i, v := range cars {
		rows[i] = motorlist.Row{Card: v.Card, ID: v.ID, Owner: owner}
		byID[v.ID] = i
	}
	ids := motorlist.Search(rows, owner, c.Query("q"))
	switch c.Query("sort") {
	case "brand":
		sort.SliceStable(ids, func(i, j int) bool {
			a, b := cars[byID[ids[i]]], cars[byID[ids[j]]]
			return strings.ToLower(a.Brand+" "+a.Model) < strings.ToLower(b.Brand+" "+b.Model)
		})
	case "mileage":
		sort.SliceStable(ids, func(i, j int) bool { return *cars[byID[ids[i]]].Mileage > *cars[byID[ids[j]]].Mileage })
	case "year":
		sort.SliceStable(ids, func(i, j int) bool { return cars[byID[ids[i]]].Year > cars[byID[ids[j]]].Year })
	}
	page, _ := strconv.Atoi(c.Query("page"))
	page = max(1, min(page, (len(ids)+19)/20))
	out := []car{}
	for _, id := range ids[(page-1)*20:] {
		out = append(out, cars[byID[id]])
		if len(out) == 20 {
			break
		}
	}
	c.JSON(200, gin.H{"items": out, "count": len(ids), "page": page, "total": len(cars)})
}
func id(c *gin.Context) int64 { v, _ := strconv.ParseInt(c.Param("id"), 10, 64); return v }
func one(c *gin.Context) {
	var v car
	if db.Raw(selectCars+" AND v.id=?", c.GetInt64("uid"), id(c)).Scan(&v).RowsAffected != 1 {
		fail(c, 404, "Карточка не найдена")
		return
	}
	c.JSON(200, v)
}
func photo(c *gin.Context) {
	var p struct{ StorageKey, MimeType string }
	if db.Raw(`SELECT storage_key,mime_type FROM registry.vehicle_photos p JOIN registry.active_vehicles v
 ON v.id=p.vehicle_id WHERE v.user_id=? AND v.id=?`, c.GetInt64("uid"), id(c)).Scan(&p).RowsAffected != 1 {
		fail(c, 404, "Нет фотографии")
		return
	}
	c.Header("Content-Type", p.MimeType)
	c.File(filepath.Join(folder, p.StorageKey))
}
func remove(c *gin.Context) {
	res := db.Exec(`UPDATE registry.vehicles SET deleted_at=now(),updated_at=now(),version=version+1
 WHERE id=? AND user_id=? AND deleted_at IS NULL AND version=?`, id(c), c.GetInt64("uid"), c.Query("version"))
	if res.RowsAffected != 1 {
		fail(c, 409, "Обновите список и повторите удаление")
		return
	}
	c.JSON(200, true)
}

var invalid = map[string]string{"brand": "Укажите марку", "model": "Укажите модель", "year": "Год должен быть от 1886 до текущего", "vin": "VIN должен содержать 17 латинских букв и цифр без I, O и Q", "plate": "Укажите госномер", "mileage": "Пробег должен быть целым числом от 0", "power": "Мощность должна быть больше нуля"}

func readPhoto(c *gin.Context, f *multipart.FileHeader) ([]byte, string) {
	if f.Size > 5<<20 {
		fail(c, 400, "Фото больше 5 МиБ")
		return nil, ""
	}
	file, e := f.Open()
	if e != nil {
		fail(c, 400, "Ошибка чтения фото")
		return nil, ""
	}
	defer file.Close()
	data, e := io.ReadAll(file)
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	if e != nil || err != nil || (format != "jpeg" && format != "png") || int64(cfg.Width)*int64(cfg.Height) > 25000000 {
		fail(c, 400, "Выберите JPEG или PNG до 25 Мп")
		return nil, ""
	}
	if _, _, e = image.Decode(bytes.NewReader(data)); e != nil {
		fail(c, 400, "Фотография повреждена")
		return nil, ""
	}
	return data, "image/" + format

}
func save(c *gin.Context) {
	var v car
	if c.Request.ParseMultipartForm(6<<20) != nil || json.Unmarshal([]byte(c.PostForm("data")), &v) != nil {
		fail(c, 400, "Проверьте числа и размер фотографии")
		return
	}
	clean, field := motorlist.Prepare(v.Card, time.Now().Year())
	if field != "" {
		fail(c, 400, invalid[field])
		return
	}
	if strings.Trim(strings.ReplaceAll(clean.Plate, "-", ""), " \t") == "" {
		fail(c, 400, invalid["plate"])
		return
	}
	v.Card = clean
	var name, old, mime string
	var data []byte
	if f, err := c.FormFile("photo"); err == nil {
		data, mime = readPhoto(c, f)
		if data == nil {
			return
		}
		name = key()
		if os.WriteFile(filepath.Join(folder, name), data, 0600) != nil {
			fail(c, 500, "Не удалось записать фото")
			return
		}
	}
	owner := c.GetInt64("uid")
	args := []any{v.Brand, v.Model, v.Year, v.VIN, v.Plate, v.Mileage, v.Color, v.BodyType, v.Fuel, v.Power, owner}
	var saved int64
	err := db.Transaction(func(tx *gorm.DB) error {
		sql := "INSERT INTO registry.vehicles(brand,model,year,vin,plate,mileage,color,body_type,fuel,power,user_id) VALUES (?,?,?,?,?,?,?,?,?,?,?) RETURNING id"
		if c.Request.Method == "PUT" {
			sql = `UPDATE registry.vehicles SET brand=?,model=?,year=?,vin=?,plate=?,mileage=?,color=?,body_type=?,fuel=?,power=?,updated_at=now(),version=version+1
 WHERE user_id=? AND id=? AND version=? AND deleted_at IS NULL RETURNING id`
			args = append(args, id(c), v.Version)
		}
		res := tx.Raw(sql, args...).Scan(&saved)
		if res.Error != nil {
			return res.Error
		}
		if saved == 0 {
			return gorm.ErrRecordNotFound
		}
		if name == "" {
			return nil
		}
		if err := tx.Raw("SELECT storage_key FROM registry.vehicle_photos WHERE vehicle_id=?", saved).Scan(&old).Error; err != nil {
			return err
		}
		return tx.Exec(`INSERT INTO registry.vehicle_photos(vehicle_id,storage_key,mime_type,size_bytes) VALUES (?,?,?,?)
 ON CONFLICT(vehicle_id) DO UPDATE SET storage_key=excluded.storage_key,mime_type=excluded.mime_type,size_bytes=excluded.size_bytes,uploaded_at=now()`, saved, name, mime, len(data)).Error
	})
	if err != nil {
		if name != "" {
			os.Remove(filepath.Join(folder, name))
		}
		var pe *pgconn.PgError
		if errors.As(err, &pe) && pe.Code == "23505" {
			fail(c, 409, "Такой VIN уже есть в вашем гараже")
			return
		}
		if errors.Is(err, gorm.ErrRecordNotFound) {
			fail(c, 409, "Карточка недоступна или изменилась. Обновите список")
			return
		}
		fail(c, 500, "Не удалось сохранить карточку")
		return
	}
	if old != "" {
		os.Remove(filepath.Join(folder, old))
	}
	c.JSON(200, gin.H{"ID": saved})
}
