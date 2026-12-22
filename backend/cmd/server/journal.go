package main

import (
	_ "embed"
	"github.com/gin-gonic/gin"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

//go:embed journal.sql
var journalDDL string

type entry struct {
	ID, VehicleID, Version int64
	Kind, Title, Date      string
	Vehicle                string
	Odometer               int64
	Mileage                *int64
	Milliliters            *int64
	FullTank               bool
	Amount                 int64 // kopecks
}

func (e *entry) validate(today string) string {
	e.Title = strings.TrimSpace(e.Title)
	if e.Title == "" || utf8.RuneCountInString(e.Title) > 120 {
		return "Введите название до 120 символов"
	}
	if e.Mileage != nil && (*e.Mileage < 0 || *e.Mileage > 999999999) {
		return "Проверьте пробег"
	}
	if e.Amount < 0 || e.Amount > 99999999999 {
		return "Проверьте сумму"
	}
	if e.Date != "" {
		if _, err := time.Parse("2006-01-02", e.Date); err != nil || e.Date < "1886-01-01" {
			return "Проверьте дату"
		}
	}
	if e.Milliliters != nil && (e.Kind != "fuel" || *e.Milliliters < 1 || *e.Milliliters > 9999999) {
		return "Укажите объём от 0,001 до 9999,999 л только для заправки"
	}
	if e.FullTank && (e.Milliliters == nil || e.Mileage == nil) {
		return "Для полного бака укажите литры и пробег"
	}
	switch e.Kind {
	case "plan":
		if e.Date == "" && e.Mileage == nil {
			return "Укажите дату или пробег для напоминания"
		}
		if e.Amount != 0 {
			return "Планы не входят в расходы"
		}
	case "service", "repair", "fuel", "other":
		if e.Date == "" || e.Date > today {
			return "Выберите сегодняшнюю или прошедшую дату"
		}
	default:
		return "Выберите категорию"
	}
	return ""
}

func readings(c *gin.Context) {
	items := []struct {
		VehicleID, Mileage int64
		Date               string
	}{}
	err := db.Raw(`SELECT r.vehicle_id,r.mileage,to_char(r.recorded_at AT TIME ZONE 'Europe/Moscow','YYYY-MM-DD') AS date
 FROM registry.readings r JOIN registry.active_vehicles v ON r.vehicle_id=v.id
 WHERE v.user_id=? ORDER BY r.recorded_at,r.id`, c.GetInt64("uid")).Scan(&items).Error
	if err != nil {
		fail(c, 500, "Не удалось загрузить пробег")
		return
	}
	c.JSON(200, items)
}

func journal(c *gin.Context) {
	items := []entry{}
	err := db.Raw(`SELECT j.id,j.vehicle_id,j.kind,j.title,j.mileage,j.amount,j.milliliters,j.full_tank,j.version,
 concat(v.brand,' ',v.model,' · ',v.plate) AS vehicle, v.mileage AS odometer,
 coalesce(to_char(j.event_date,'YYYY-MM-DD'),'') AS date
 FROM registry.journal j JOIN registry.active_vehicles v ON j.vehicle_id=v.id
 WHERE v.user_id=? ORDER BY j.event_date DESC NULLS LAST,j.id DESC`, c.GetInt64("uid")).Scan(&items).Error
	if err != nil {
		fail(c, 500, "Не удалось загрузить журнал")
		return
	}
	c.JSON(200, items)
}

func writeEntry(c *gin.Context) {
	owner := c.GetInt64("uid")
	record, _ := strconv.ParseInt(c.Param("record"), 10, 64)
	var e entry
	if c.ShouldBindJSON(&e) != nil {
		fail(c, 400, "Проверьте данные записи")
		return
	}
	if c.Request.Method != "DELETE" {
		today := time.Now().In(time.FixedZone("MSK", 10800)).Format("2006-01-02")
		if msg := e.validate(today); msg != "" {
			fail(c, 400, msg)
			return
		}
	}
	var query string
	var args []any
	values := []any{e.Kind, e.Title, e.Mileage, e.Amount, e.Milliliters, e.FullTank, e.Date}
	switch c.Request.Method {
	case "POST":
		query = `INSERT INTO registry.journal(kind,title,mileage,amount,milliliters,full_tank,event_date,vehicle_id)
 SELECT ?,?,?,?,?,?,NULLIF(?,'')::date,id FROM registry.active_vehicles WHERE id=? AND user_id=?`
		args = append(values, id(c), owner)
	case "PUT":
		query = `UPDATE registry.journal j SET kind=?,title=?,mileage=?,amount=?,milliliters=?,full_tank=?,event_date=NULLIF(?,'')::date,version=j.version+1
 FROM registry.active_vehicles v WHERE v.id=j.vehicle_id AND v.id=? AND v.user_id=? AND j.id=? AND j.version=?`
		args = append(values, id(c), owner, record, e.Version)
	case "DELETE":
		query = `DELETE FROM registry.journal j USING registry.active_vehicles v
 WHERE v.id=j.vehicle_id AND v.id=? AND v.user_id=? AND j.id=? AND j.version=?`
		args = []any{id(c), owner, record, e.Version}
	}
	res := db.Exec(query, args...)
	if res.Error != nil {
		fail(c, 500, "Ошибка записи в журнал")
		return
	}
	if res.RowsAffected != 1 {
		fail(c, 409, "Запись изменилась или недоступна. Обновите страницу")
		return
	}
	c.JSON(200, true)
}
