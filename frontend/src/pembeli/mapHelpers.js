// Google Maps marker + map styling helpers for the buyer experience.
// All functions assume window.google is available (call only after isLoaded).

export const MAP_STYLE = [
  { featureType: "poi", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "transit", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
];

const svgMarker = (color, ring) => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="44" height="54" viewBox="0 0 44 54">
      <defs><filter id="s" x="-40%" y="-30%" width="180%" height="170%">
        <feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity="0.35"/></filter></defs>
      <path filter="url(#s)" d="M22 2C12 2 4 10 4 20c0 12 18 30 18 30s18-18 18-30C40 10 32 2 22 2z" fill="${color}"/>
      <circle cx="22" cy="20" r="9" fill="#fff"/>
      <circle cx="22" cy="20" r="5" fill="${ring}"/>
    </svg>`;
  return "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg);
};

// keliling online = orange (summonable), keliling offline = muted, menetap = green
export const vendorIcon = (vendor) => {
  const online = vendor.is_online !== false;
  let color = "#22C55E"; // menetap
  let ring = "#16A34A";
  if (vendor.type === "keliling") {
    color = online ? "#FF6B00" : "#9CA3AF";
    ring = online ? "#E66000" : "#6B7280";
  }
  return {
    url: svgMarker(color, ring),
    scaledSize: new window.google.maps.Size(40, 49),
    anchor: new window.google.maps.Point(20, 49),
  };
};

export const buyerIcon = () => ({
  path: window.google.maps.SymbolPath.CIRCLE,
  scale: 8,
  fillColor: "#2563EB",
  fillOpacity: 1,
  strokeColor: "#fff",
  strokeWeight: 3,
});
