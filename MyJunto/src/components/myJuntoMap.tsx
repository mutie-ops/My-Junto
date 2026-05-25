import React, { useEffect, useState, useRef } from "react";
import WebMap from "@arcgis/core/WebMap";
import MapView from "@arcgis/core/views/MapView";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import "@arcgis/core/assets/esri/themes/light/main.css";
import "./myJuntoMap.css";

interface featureDetails {
  objectId: number;
  name: string;
  category: number;
  categoryLabel: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  latitude: number;
  longitude: number;
  phone?: string;
  url: string;
  hours_notes?: string;
  online?: boolean;
  dataSource: string;
  imageUrl?: string;
}

const MyJuntoMap: React.FC = () => {
  const mapDiv = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const layerRef = useRef<FeatureLayer | null>(null);

  const [selectedFeature, setSelectedFeature] = useState<featureDetails | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>("All");
  
  // NEW STATE: Store our dynamically fetched categories
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    if (!mapDiv.current) return;

    let ignore = false;

    const webmap = new WebMap({
      portalItem: {
        id: "89823f25deef44bdb846b53b6176d7cc" // Your Web Map ID
      }
    });

    const view = new MapView({
      container: mapDiv.current,
      map: webmap,
      center: [-118.2437, 34.0522],
      zoom: 10
    });

    viewRef.current = view;

    view.when(() => {
      if (ignore) return;

      const myLayer = webmap.layers.find((layer) => layer.title === "LA_Resources_ALL_final") as FeatureLayer;
      
      if (myLayer) {
        layerRef.current = myLayer;
        myLayer.outFields = ["*"]; 

        // NEW LOGIC: Query the layer for unique categories
        myLayer.load().then(() => {
          const query = myLayer.createQuery();
          query.where = "1=1"; // Get everything
          query.outFields = ["Category_Label"]; // Only pull this specific field
          query.returnDistinctValues = true; // Only return unique values, no duplicates
          query.returnGeometry = false; // We don't need the map points for this, making it faster

          myLayer.queryFeatures(query).then((featureSet) => {
            if (ignore) return;
            
            // Extract the string values, filter out empty ones, and sort alphabetically
            const uniqueCategories = featureSet.features
              .map((feature) => feature.attributes.Category_Label)
              .filter((val) => val !== null && val !== "")
              .sort();
              
            setCategories(uniqueCategories);
          });
        });
      }
    });

    view.on("click", async (event) => {
      const response = await view.hitTest(event);
      
      const results = response.results.filter(
        (result) => result.layer === layerRef.current || result.layer?.title === "LA_Resources_ALL_final"
      );

      if (results.length > 0) {
        const graphic = (results[0] as any).graphic;
        const attributes = graphic.attributes;

        setSelectedFeature({
          objectId: attributes.ObjectId, 
          name: attributes.Organisation_Name, 
          category: attributes.Category__,
          categoryLabel: attributes.Category_Label,
          address: attributes.Address,
          city: attributes.City,
          state: attributes.State,
          zip: String(attributes.ZIP), 
          latitude: attributes.Latitude,
          longitude: attributes.Longitude,
          phone: attributes.Phone,
          url: attributes.URL,
          hours_notes: attributes.Hours___Notes,
          online: attributes.Online_Only_ === "Yes", 
          dataSource: attributes.Data_Source,
          imageUrl: attributes.Image_URL
        });

        view.goTo({
          target: graphic.geometry,
          zoom: 15
        });

      } else {
        setSelectedFeature(null);
      }
    });

    return () => {
      ignore = true;
      if (view) {
        setTimeout(() => { try { view.destroy(); } catch (e) {} }, 100);
      }
    };
  }, []);

  const handleFilterChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedCategory = event.target.value;
    setActiveFilter(selectedCategory);

    if (layerRef.current) {
      if (selectedCategory === "All") {
        layerRef.current.definitionExpression = "1=1"; 
      } else {
        layerRef.current.definitionExpression = `Category_Label = '${selectedCategory}'`;
      }
    }
  };

  return (
    <div style={{ display: "flex", height: "100vh", width: "100vw", fontFamily: "sans-serif" }}>
      
      {/* Sidebar UI */}
      <div style={{ width: "350px", padding: "20px", backgroundColor: "#f8f9fa", overflowY: "auto", boxShadow: "2px 0 5px rgba(0,0,0,0.1)", zIndex: 10, display: "flex", flexDirection: "column" }}>
        <h2 style={{ marginTop: 0 }}>LA Resources</h2>
        
        {/* Dropdown Filter */}
        <div style={{ marginBottom: "20px" }}>
          <label htmlFor="category-filter" style={{ display: "block", marginBottom: "8px", fontWeight: "bold", fontSize: "0.9rem", color: "#495057" }}>
            Filter by Category:
          </label>
          <select 
            id="category-filter"
            value={activeFilter} 
            onChange={handleFilterChange}
            style={dropdownStyle}
          >
            <option value="All">All Resources</option>
            {/* NEW LOGIC: Map through our dynamic categories */}
            {categories.map((category, index) => (
              <option key={index} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <hr style={{ border: "1px solid #dee2e6", margin: "0 0 20px 0" }} />

        {/* Feature Details Display */}
        <div style={{ flexGrow: 1 }}>
          {selectedFeature ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <h3 style={{ margin: "0", color: "#2c3e50" }}>{selectedFeature.name}</h3>
              
              <span style={{ backgroundColor: "#e9ecef", padding: "4px 8px", borderRadius: "4px", fontSize: "0.85rem", alignSelf: "flex-start", fontWeight: "bold" }}>
                {selectedFeature.categoryLabel}
              </span>

              {selectedFeature.imageUrl && (
                <img 
                  src={selectedFeature.imageUrl} 
                  alt={selectedFeature.name} 
                  style={{ width: "100%", maxHeight: "200px", objectFit: "contain", backgroundColor: "#fff", borderRadius: "8px", border: "1px solid #eee" }} 
                />
              )}

              <div style={{ fontSize: "0.95rem", lineHeight: "1.6" }}>
                <p style={{ margin: "4px 0" }}><strong>📍 Address:</strong><br/> 
                  {selectedFeature.address}<br/>
                  {selectedFeature.city}, {selectedFeature.state} {selectedFeature.zip}
                </p>
                
                {selectedFeature.phone && (
                   <p style={{ margin: "4px 0" }}><strong>📞 Phone:</strong> {selectedFeature.phone}</p>
                )}
                
                {selectedFeature.hours_notes && (
                   <p style={{ margin: "4px 0" }}><strong>🕒 Hours:</strong> {selectedFeature.hours_notes}</p>
                )}

                {selectedFeature.url && (
                   <p style={{ margin: "12px 0 4px 0" }}>
                     <a href={selectedFeature.url} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", padding: "8px 12px", backgroundColor: "#007bff", color: "white", textDecoration: "none", borderRadius: "4px" }}>
                       Visit Website
                     </a>
                   </p>
                )}
              </div>
            </div>
          ) : (
            <div style={{ textAlign: "center", color: "#6c757d", marginTop: "40px" }}>
              <h1 style={{ fontSize: "3rem", margin: 0 }}>📍</h1>
              <p>Click on a map marker to view resource details.</p>
            </div>
          )}
        </div>
      </div>

      {/* Map Container */}
      <div ref={mapDiv} style={{ flexGrow: 1, position: "relative" }} />
    </div>
  );
};

// Styling for the dropdown
const dropdownStyle = {
  width: "100%",
  padding: "10px",
  borderRadius: "6px",
  border: "1px solid #ced4da",
  backgroundColor: "#fff",
  fontSize: "0.95rem",
  color: "#495057",
  cursor: "pointer",
  outline: "none",
  boxShadow: "inset 0 1px 2px rgba(0,0,0,0.075)"
};

export default MyJuntoMap;