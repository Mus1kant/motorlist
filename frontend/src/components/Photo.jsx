import React from "react";
import { CarFront } from "lucide-react";

export default function Photo({ vehicle }) {
  return vehicle.Photo ? (
    <img
      src={"/api/cars/" + vehicle.ID + "/photo?v=" + vehicle.Version}
      alt={vehicle.Brand + " " + vehicle.Model}
    />
  ) : (
    <div className="blank">
      <CarFront size={68} />
    </div>
  );
}
