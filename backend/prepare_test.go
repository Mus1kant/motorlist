package motorlist

import (
	"math"
	"testing"
)

func ptr[T any](v T) *T { return &v }

func sample() Card {
	return Card{" Лада ", " Веста ", " xta00000000000001 ",
		" А 123-ВС ", 2020, ptr(int64(10)), nil}
}

func TestPrepare(t *testing.T) {
	for _, tc := range []struct {
		id, want string
		change   func(*Card)
	}{
		{"V01", "", func(c *Card) {}},
		{"V02", "brand", func(c *Card) { c.Brand = " " }},
		{"V03", "model", func(c *Card) { c.Model = "" }},
		{"V04", "plate", func(c *Card) { c.Plate = " " }},
		{"V05", "year", func(c *Card) { c.Year = 1885 }},
		{"V06", "", func(c *Card) { c.Year = 1886 }},
		{"V07", "", func(c *Card) { c.Year = 2026 }},
		{"V08", "year", func(c *Card) { c.Year = 2027 }},
		{"V09", "mileage", func(c *Card) { c.Mileage = nil }},
		{"V10", "mileage", func(c *Card) { *c.Mileage = -1 }},
		{"V11", "", func(c *Card) { *c.Mileage = 0 }},
		{"V12", "power", func(c *Card) { c.Power = ptr(-1.0) }},
		{"V13", "power", func(c *Card) { c.Power = ptr(0.0) }},
		{"V14", "", func(c *Card) { c.Power = ptr(0.1) }},
		{"V15", "power", func(c *Card) { c.Power = ptr(math.NaN()) }},
		{"V16", "power", func(c *Card) { c.Power = ptr(math.Inf(1)) }},
		{"V17", "vin", func(c *Card) { c.VIN = "" }},
		{"V18", "vin", func(c *Card) { c.VIN = "XTA0000000000000" }},
		{"V19", "vin", func(c *Card) { c.VIN = "XTA000000000000001" }},
		{"V20", "vin", func(c *Card) { c.VIN = "XTI00000000000001" }},
		{"V21", "vin", func(c *Card) { c.VIN = "XTo00000000000001" }},
		{"V22", "vin", func(c *Card) { c.VIN = "XTQ00000000000001" }},
		{"V23", "vin", func(c *Card) { c.VIN = "XTХ00000000000001" }},
		{"V24", "vin", func(c *Card) { c.VIN = "XT-00000000000001" }},
		{"V25", "vin", func(c *Card) { c.VIN = "XT 00000000000001" }},
	} {
		t.Run(tc.id, func(t *testing.T) {
			c := sample()
			tc.change(&c)
			got, err := Prepare(c, 2026)
			if err != tc.want {
				t.Fatalf("error=%q want %q", err, tc.want)
			}
			if err != "" {
				if got != (Card{}) {
					t.Fatal("partial card")
				}
				return
			}
			c.Brand, c.Model = "Лада", "Веста"
			c.Plate, c.VIN = "А 123-ВС", "XTA00000000000001"
			if got != c {
				t.Fatalf("card=%+v want %+v", got, c)
			}
		})
	}
}
