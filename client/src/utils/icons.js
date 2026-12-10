// Curated icon set (keeps the bundle small vs importing all of lucide).
// Category icons stored in the DB must be one of these names.
import {
  Hotel, Gem, TreePalm, BedDouble, Coffee, DoorOpen, Wheat, Building, Home, Castle, Mountain, Sparkles,
  Landmark, Tent, Waves, Grape, Sailboat, PawPrint, Sun, Snowflake, Ship, Tractor, Flower2, Leaf, Bike,
  Wifi, Car, AirVent, Tv, Flame, Laptop, Wind, Lock, Wine, Bath, Fence, UtensilsCrossed, CookingPot,
  Refrigerator, Trees, Beef, Eye, ArrowUpDown, Dumbbell, Utensils, Martini, PlugZap, ConciergeBell, Plane,
  Luggage, Shirt, BellRing, Baby, Armchair, Accessibility, Footprints, ShowerHead, AlarmSmoke, Cross,
  FireExtinguisher, Cctv, Droplets, Umbrella, MapPin,
} from 'lucide-react';

export const CATEGORY_ICONS = {
  Hotel, Gem, TreePalm, BedDouble, Coffee, DoorOpen, Wheat, Building, Home, Castle, Mountain, Sparkles,
  Landmark, Tent, Waves, Grape, Sailboat, PawPrint, Sun, Snowflake, Ship, Tractor, Flower2, Leaf, Bike, MapPin,
};

export const categoryIcon = (name) => CATEGORY_ICONS[name] || Home;

export const AMENITY_ICONS = {
  wifi: Wifi, parking: Car, pool: Waves, aircon: AirVent, breakfast: Coffee, petFriendly: PawPrint,
  tv: Tv, heating: Flame, workspace: Laptop, hairdryer: Wind, safe: Lock, minibar: Wine, privateBathroom: Bath, balcony: Fence,
  kitchen: CookingPot, kitchenette: UtensilsCrossed, coffeeMaker: Coffee, fridge: Refrigerator, dishwasher: Droplets,
  garden: Trees, terrace: Sun, bbq: Beef, seaView: Eye, mountainView: Mountain, beachAccess: Umbrella,
  elevator: ArrowUpDown, gym: Dumbbell, spa: Sparkles, restaurant: Utensils, bar: Martini, evCharger: PlugZap,
  reception24h: ConciergeBell, airportShuttle: Plane, luggageStorage: Luggage, laundry: Shirt, bikeRental: Bike, roomService: BellRing,
  cribs: Baby, highChair: Armchair, familyRooms: Home, playground: Footprints,
  wheelchair: Accessibility, groundFloor: Building, accessibleBathroom: ShowerHead,
  smokeAlarm: AlarmSmoke, firstAid: Cross, fireExtinguisher: FireExtinguisher, cctvOutside: Cctv,
};

export const amenityIcon = (key) => AMENITY_ICONS[key] || Sparkles;
