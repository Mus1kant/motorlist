package motorlist

import (
	"math"
	"regexp"
	"strings"
	"time"
)

type Card struct {
	Brand, Model, VIN, Plate string
	Year                     int
	Mileage                  *int64
	Power                    *float64
}

var vin = regexp.MustCompile("^[A-HJ-NPR-Za-hj-npr-z0-9]{17}$")

// Prepare validates input before persistence. The caller supplies the server year.
func Prepare(c Card, year int) (Card, string) {
	c.Brand = strings.TrimSpace(c.Brand)
	c.Model = strings.TrimSpace(c.Model)
	c.Plate = strings.TrimSpace(c.Plate)
	c.VIN = strings.TrimSpace(c.VIN)
	switch {
	case c.Brand == "":
		return Card{}, "brand"
	case c.Model == "":
		return Card{}, "model"
	case c.Plate == "":
		return Card{}, "plate"
	case !vin.MatchString(c.VIN):
		return Card{}, "vin"
	case c.Year < 1886 || c.Year > year:
		return Card{}, "year"
	case c.Mileage == nil || *c.Mileage < 0:
		return Card{}, "mileage"
	case c.Power != nil && (!(*c.Power > 0) || math.IsInf(*c.Power, 1)):
		return Card{}, "power"
	}
	c.VIN = strings.ToUpper(c.VIN)
	return c, ""
}

type Row struct {
	Card
	ID, Owner int64
	DeletedAt *time.Time
}

func compact(s string) string {
	return strings.NewReplacer(" ", "", "-", "").Replace(s)
}

// Search returns matching IDs in input order. Owner comes from the session.
func Search(rows []Row, owner int64, query string) []int64 {
	var ids []int64
	q := strings.ToUpper(strings.TrimSpace(query))
	plate := compact(q)
	for _, r := range rows {
		if owner <= 0 || r.Owner != owner || r.DeletedAt != nil {
			continue
		}
		if q == "" || strings.Contains(strings.ToUpper(r.Brand), q) ||
			strings.Contains(strings.ToUpper(r.Model), q) ||
			strings.Contains(strings.ToUpper(r.VIN), q) ||
			(plate != "" && strings.Contains(compact(strings.ToUpper(r.Plate)), plate)) {
			ids = append(ids, r.ID)
		}
	}
	return ids
}
