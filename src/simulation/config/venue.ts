import type { VenueConfiguration } from "../../domain/stadium/types";

/**
 * Meridian Park Stadium is an entirely fictional demonstration venue. It
 * is not a real FIFA venue, does not use any real stadium's map or data,
 * and every id/name/number below exists only to give the simulator a
 * coherent, connected topology to populate (P-007).
 *
 * Topology summary:
 *   - Main Entry Plaza feeds North and South Concourse.
 *   - Each concourse feeds one seating bowl and the shared Transit Hub.
 *   - Transit Hub is the only zone connected to both concourses, mirroring
 *     a real venue's single shared arrival/departure spine.
 */
export const MERIDIAN_PARK_STADIUM: VenueConfiguration = {
  id: "venue-meridian-park",
  name: "Meridian Park Stadium (fictional demonstration venue)",
  capacity: 60000,
  zones: [
    {
      id: "zone-entry-plaza",
      name: "Main Entry Plaza",
      type: "ENTRY_PLAZA",
      capacity: 12000,
      adjacentZoneIds: ["zone-concourse-north", "zone-concourse-south"],
    },
    {
      id: "zone-concourse-north",
      name: "North Concourse",
      type: "CONCOURSE",
      capacity: 8000,
      adjacentZoneIds: ["zone-entry-plaza", "zone-bowl-east", "zone-transit-hub"],
    },
    {
      id: "zone-concourse-south",
      name: "South Concourse",
      type: "CONCOURSE",
      capacity: 8000,
      adjacentZoneIds: ["zone-entry-plaza", "zone-bowl-west", "zone-transit-hub"],
    },
    {
      id: "zone-bowl-east",
      name: "Lower Bowl East",
      type: "SEATING_BOWL",
      capacity: 20000,
      adjacentZoneIds: ["zone-concourse-north"],
    },
    {
      id: "zone-bowl-west",
      name: "Lower Bowl West",
      type: "SEATING_BOWL",
      capacity: 20000,
      adjacentZoneIds: ["zone-concourse-south"],
    },
    {
      id: "zone-transit-hub",
      name: "Transit Hub",
      type: "TRANSIT_HUB",
      capacity: 6000,
      adjacentZoneIds: ["zone-concourse-north", "zone-concourse-south"],
    },
  ],
  gates: [
    {
      id: "gate-a-north",
      name: "Gate A (North)",
      capacityPerMinute: 180,
      accessible: true,
    },
    {
      id: "gate-b-south",
      name: "Gate B (South)",
      capacityPerMinute: 180,
      accessible: true,
    },
    {
      id: "gate-c-east",
      name: "Gate C (East)",
      capacityPerMinute: 140,
      accessible: false,
    },
    {
      id: "gate-d-west",
      name: "Gate D (West)",
      capacityPerMinute: 140,
      accessible: true,
    },
  ],
  facilities: [
    {
      id: "facility-restroom-north",
      name: "North Concourse Restrooms",
      type: "RESTROOM",
      zoneId: "zone-concourse-north",
      accessible: true,
    },
    {
      id: "facility-restroom-south",
      name: "South Concourse Restrooms",
      type: "RESTROOM",
      zoneId: "zone-concourse-south",
      accessible: true,
    },
    {
      id: "facility-concession-north",
      name: "North Concourse Concessions",
      type: "CONCESSION",
      zoneId: "zone-concourse-north",
      accessible: true,
    },
    {
      id: "facility-concession-south",
      name: "South Concourse Concessions",
      type: "CONCESSION",
      zoneId: "zone-concourse-south",
      accessible: true,
    },
    {
      id: "facility-medical-plaza",
      name: "Entry Plaza Medical Station",
      type: "MEDICAL_STATION",
      zoneId: "zone-entry-plaza",
      accessible: true,
    },
    {
      id: "facility-guest-services-plaza",
      name: "Entry Plaza Guest Services",
      type: "GUEST_SERVICES",
      zoneId: "zone-entry-plaza",
      accessible: true,
    },
    {
      id: "facility-retail-transit",
      name: "Transit Hub Retail",
      type: "RETAIL",
      zoneId: "zone-transit-hub",
      accessible: true,
    },
    {
      id: "facility-accessibility-services-plaza",
      name: "Entry Plaza Accessibility Services",
      type: "ACCESSIBILITY_SERVICES",
      zoneId: "zone-entry-plaza",
      accessible: true,
    },
  ],
  resources: [
    {
      id: "resource-medical-1",
      type: "MEDICAL",
      homeZoneId: "zone-entry-plaza",
      responseCapability: 4,
    },
    {
      id: "resource-medical-2",
      type: "MEDICAL",
      homeZoneId: "zone-bowl-east",
      responseCapability: 3,
    },
    {
      id: "resource-security-1",
      type: "SECURITY",
      homeZoneId: "zone-concourse-north",
      responseCapability: 3,
    },
    {
      id: "resource-security-2",
      type: "SECURITY",
      homeZoneId: "zone-concourse-south",
      responseCapability: 3,
    },
    {
      id: "resource-crowd-mgmt-1",
      type: "CROWD_MANAGEMENT",
      homeZoneId: "zone-transit-hub",
      responseCapability: 2,
    },
    {
      id: "resource-crowd-mgmt-2",
      type: "CROWD_MANAGEMENT",
      homeZoneId: "zone-entry-plaza",
      responseCapability: 2,
    },
    {
      id: "resource-maintenance-1",
      type: "MAINTENANCE",
      homeZoneId: "zone-bowl-west",
      responseCapability: 2,
    },
    {
      id: "resource-guest-services-1",
      type: "GUEST_SERVICES",
      homeZoneId: "zone-entry-plaza",
      responseCapability: 1,
    },
  ],
  transportationNodes: [
    {
      id: "transport-bus-hub",
      type: "BUS",
      name: "Meridian Park Bus Hub",
    },
    {
      id: "transport-train-station",
      type: "TRAIN",
      name: "Meridian Park Rail Station",
    },
    {
      id: "transport-shuttle-stop",
      type: "SHUTTLE",
      name: "Fan Shuttle Stop",
    },
    {
      id: "transport-parking-structure",
      type: "PARKING",
      name: "North Parking Structure",
    },
  ],
};
