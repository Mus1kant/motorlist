package motorlist

import (
	"slices"
	"testing"
	"time"
)

var now = time.Date(2026, 12, 21, 12, 0, 0, 0, time.UTC)

func TestSearch(t *testing.T) {
	c := sample()
	rows := []Row{{c, 1, 1, nil}, {c, 2, 2, nil}, {c, 3, 1, &now}, {c, 4, 1, nil}}
	for _, tc := range []struct {
		id, q string
		owner int64
		want  []int64
	}{
		{"S01", "", 1, []int64{1, 4}},
		{"S02", "аД", 1, []int64{1, 4}},
		{"S03", "ЕсТ", 1, []int64{1, 4}},
		{"S04", " tA0 ", 2, []int64{2}},
		{"S05", "а1-23 в", 1, []int64{1, 4}},
		{"S06", "A123", 1, nil},
		{"S07", "xyz", 1, nil},
		{"S08", "-", 2, nil},
		{"S09", "", 0, nil},
		{"S10", "лада", 3, nil},
	} {
		t.Run(tc.id, func(t *testing.T) {
			got := Search(rows, tc.owner, tc.q)
			if !slices.Equal(got, tc.want) {
				t.Fatalf("IDs=%v want %v", got, tc.want)
			}
		})
	}
}

func TestAdd(t *testing.T) {
	for _, tc := range []struct {
		id      string
		owner   int64
		deleted bool
		year    int
		want    string
	}{
		{"A01", 0, false, 2020, "owner"},
		{"A02", 1, false, 2027, "year"},
		{"A03", 1, false, 2020, "duplicate"},
		{"A04", 2, false, 2020, ""},
		{"A05", 1, true, 2020, ""},
	} {
		t.Run(tc.id, func(t *testing.T) {
			var r Registry
			c := sample()
			if _, err := r.Add(1, c, now); err != "" {
				t.Fatal(err)
			}
			if tc.deleted {
				r.rows[0].DeletedAt = &now
			}
			c.Year = tc.year
			c.VIN = "XTA00000000000001"
			c.Power = ptr(90.5)
			id, err := r.Add(tc.owner, c, now)
			if err != tc.want {
				t.Fatalf("error=%q want %q", err, tc.want)
			}
			if err != "" {
				if id != 0 || len(r.rows) != 1 {
					t.Fatal("unexpected insert")
				}
				return
			}
			*c.Power = 0
			*c.Mileage = 99
			v := r.rows[1]
			if id != 2 || v.Owner != tc.owner || *v.Power != 90.5 ||
				*v.Mileage != 10 || v.DeletedAt != nil {
				t.Fatalf("row=%+v", v)
			}
		})
	}
}

func TestFind(t *testing.T) {
	t.Run("F01", func(t *testing.T) {
		var r Registry
		for _, owner := range []int64{1, 2} {
			if _, err := r.Add(owner, sample(), now); err != "" {
				t.Fatal(err)
			}
		}
		c := sample()
		c.VIN = "XTA00000000000002"
		c.Brand = "УАЗ"
		if _, err := r.Add(1, c, now); err != "" {
			t.Fatal(err)
		}
		for _, tc := range []struct {
			owner int64
			q     string
			want  []int64
		}{
			{1, "xta", []int64{1, 3}},
			{2, "xta", []int64{2}},
			{1, "лад", []int64{1}},
			{2, "УАЗ", nil},
		} {
			got := r.Find(tc.owner, tc.q)
			if !slices.Equal(got, tc.want) {
				t.Fatalf("%d %s: %v want %v", tc.owner, tc.q, got, tc.want)
			}
		}
	})
}
