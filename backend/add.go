package motorlist

import "time"

// Registry is a sequential in-memory implementation for one application session.
type Registry struct {
	rows []Row
}

func (r *Registry) Add(owner int64, c Card, now time.Time) (int64, string) {
	if owner <= 0 {
		return 0, "owner"
	}
	clean, err := Prepare(c, now.Year())
	if err != "" {
		return 0, err
	}
	for _, v := range r.rows {
		if v.Owner == owner && v.DeletedAt == nil && v.VIN == clean.VIN {
			return 0, "duplicate"
		}
	}
	km := *clean.Mileage
	clean.Mileage = &km
	if clean.Power != nil {
		p := *clean.Power
		clean.Power = &p
	}
	id := int64(len(r.rows) + 1)
	r.rows = append(r.rows, Row{clean, id, owner, nil})
	return id, ""
}

func (r *Registry) Find(owner int64, q string) []int64 {
	return Search(r.rows, owner, q)
}
