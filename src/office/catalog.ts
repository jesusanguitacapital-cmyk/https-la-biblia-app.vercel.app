export const OFFICE_CATALOG = {
  desk: { w: 2, h: 1, color: '#BB894D', mounted: false, walkable: false },
  chair: { w: 1, h: 1, color: '#30211B', mounted: false, walkable: false },
  monitor: { w: 0, h: 0, color: '#D2AE77', mounted: true, walkable: true },
  screen: { w: 0, h: 0, color: '#D2AE77', mounted: true, walkable: true },
  keyboard: { w: 0, h: 0, color: '#D2AE77', mounted: true, walkable: true },
  lamp: { w: 0, h: 0, color: '#F6DD5B', mounted: true, walkable: true },
  bookshelf: { w: 1, h: 1, color: '#97623B', mounted: true, walkable: true },
  whiteboard: { w: 3, h: 1, color: '#DEC28B', mounted: true, walkable: true },
  plant: { w: 1, h: 1, color: '#6E7B3A', mounted: false, walkable: true },
  sofa: { w: 3, h: 1, color: '#30211B', mounted: false, walkable: false },
  coffee_table: { w: 2, h: 1, color: '#BB894D', mounted: false, walkable: false },
  rug: { w: 4, h: 3, color: '#7A4A3A', mounted: false, decal: true, walkable: true },
  water_cooler: { w: 1, h: 1, color: '#6F9DB2', mounted: false, walkable: false },
  sign_logo: { w: 4, h: 1, color: '#F0BE3C', mounted: true, walkable: true },
} as const

export type CatalogType = keyof typeof OFFICE_CATALOG
