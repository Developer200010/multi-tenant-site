// Amenity catalogue, grouped like Booking.com's facilities list.
// Labels live in the client i18n files (amenities.<key>).
export const AMENITY_GROUPS = {
  popular: ['wifi', 'parking', 'pool', 'aircon', 'breakfast', 'petFriendly'],
  room: ['tv', 'heating', 'workspace', 'hairdryer', 'safe', 'minibar', 'privateBathroom', 'balcony'],
  kitchen: ['kitchen', 'kitchenette', 'coffeeMaker', 'fridge', 'dishwasher'],
  outdoor: ['garden', 'terrace', 'bbq', 'seaView', 'mountainView', 'beachAccess'],
  facilities: ['elevator', 'gym', 'spa', 'restaurant', 'bar', 'evCharger'],
  services: ['reception24h', 'airportShuttle', 'luggageStorage', 'laundry', 'bikeRental', 'roomService'],
  family: ['cribs', 'highChair', 'familyRooms', 'playground'],
  accessibility: ['wheelchair', 'groundFloor', 'accessibleBathroom'],
  safety: ['smokeAlarm', 'firstAid', 'fireExtinguisher', 'cctvOutside'],
};

export const AMENITY_KEYS = [...new Set(Object.values(AMENITY_GROUPS).flat())];
