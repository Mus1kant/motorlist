package main

import "testing"

func TestJournal(t *testing.T) {
	km := int64(10000)
	zero := int64(0)
	for _, tc := range []struct {
		name  string
		data  entry
		valid bool
	}{
		{"full tank", entry{Kind: "fuel", Date: "2026-01-02", FullTank: true, Mileage: &km, Milliliters: &km}, true},
		{"missing mileage", entry{Kind: "fuel", Date: "2026-01-02", FullTank: true, Milliliters: &km}, false},
		{"zero volume", entry{Kind: "fuel", Date: "2026-01-02", Milliliters: &zero}, false},
		{"unexpected volume", entry{Kind: "repair", Date: "2026-01-02", Milliliters: &km}, false},
		{"date", entry{Kind: "plan", Date: "2027-01-02"}, true},
		{"distance", entry{Kind: "plan", Mileage: &km}, true},
		{"no threshold", entry{Kind: "plan"}, false},
		{"planned cost", entry{Kind: "plan", Mileage: &km, Amount: 1}, false},
		{"invalid date", entry{Kind: "service", Date: "2026-02-29"}, false},
		{"negative cost", entry{Kind: "fuel", Date: "2026-01-02", Amount: -1}, false},
		{"future expense", entry{Kind: "repair", Date: "2027-01-02"}, false},
		{"expense", entry{Kind: "other", Date: "2026-12-21", Amount: 12345}, true},
		{"unknown", entry{Kind: "invalid", Date: "2026-12-21"}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			tc.data.Title = "Запись"
			if (tc.data.validate("2026-12-21") == "") != tc.valid {
				t.Fatal(tc.name)
			}
		})
	}
}
