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
  geometry?: any;
}

const MyJuntoMap: React.FC = () => {
  const mapDiv = useRef<HTMLDivElement>(null);
  const viewRef = useRef<MapView | null>(null);
  const layerRef = useRef<FeatureLayer | null>(null);

  const [activeFilter, setActiveFilter] = useState<string>("All");
  const [categories, setCategories] = useState<string[]>([]);
  const [sidebarList, setSidebarList] = useState<featureDetails[]>([]);

  const extractFeatureDetails = (attributes: any, geometry: any): featureDetails => {
    return {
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
      imageUrl: attributes.Image_URL,
      geometry: geometry,
    };
  };

  const fetchFeaturesForSidebar = async (layer: FeatureLayer, categoryLabel: string) => {
    const query = layer.createQuery();
    query.where = categoryLabel === "All" ? "1=1" : `Category_Label = '${categoryLabel}'`;
    query.outFields = ["*"];
    query.returnGeometry = true; 

    const results = await layer.queryFeatures(query);
    const parsedFeatures = results.features.map(feature => 
      extractFeatureDetails(feature.attributes, feature.geometry)
    );
    
    setSidebarList(parsedFeatures);
  };

  useEffect(() => {
    if (!mapDiv.current) return;
    let ignore = false;

    const webmap = new WebMap({
      portalItem: { id: "89823f25deef44bdb846b53b6176d7cc" }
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

        myLayer.load().then(() => {
          if (ignore) return;

          const categoryQuery = myLayer.createQuery();
          categoryQuery.where = "1=1";
          categoryQuery.outFields = ["Category_Label"];
          categoryQuery.returnDistinctValues = true;
          categoryQuery.returnGeometry = false;

          myLayer.queryFeatures(categoryQuery).then((featureSet) => {
            if (ignore) return;
            const uniqueCategories = featureSet.features
              .map((f) => f.attributes.Category_Label)
              .filter((val) => val)
              .sort();
            setCategories(uniqueCategories);
          });

          fetchFeaturesForSidebar(myLayer, "All");
        });
      }
    });

    view.on("click", async (event) => {
      const response = await view.hitTest(event);
      const results = response.results.filter(
        (r) => r.layer === layerRef.current || r.layer?.title === "LA_Resources_ALL_final"
      );

      if (results.length > 0) {
        const graphic = (results[0] as any).graphic;
        view.goTo({ target: graphic.geometry, zoom: 16 });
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
      layerRef.current.definitionExpression = selectedCategory === "All" ? "1=1" : `Category_Label = '${selectedCategory}'`;
      fetchFeaturesForSidebar(layerRef.current, selectedCategory);
    }
  };

  const handleCardClick = (feature: featureDetails) => {
    if (viewRef.current && feature.geometry) {
      viewRef.current.goTo({
        target: feature.geometry,
        zoom: 16 
      });
    }
  };

  return (
    <div className="app-container">
      
      {/* Sidebar UI */}
      <div className="sidebar">
        <h2 className="sidebar-title">LA Resources</h2>
        
        {/* Dropdown Filter */}
        <div className="filter-container">
          <label htmlFor="category-filter" className="filter-label">
            Filter by Category:
          </label>
          <select 
            id="category-filter"
            value={activeFilter} 
            onChange={handleFilterChange}
            className="dropdown-select"
          >
            <option value="All">All Resources</option>
            {categories.map((category, index) => (
              <option key={index} value={category}>{category}</option>
            ))}
          </select>
        </div>

        <p className="list-count">
          Showing {sidebarList.length} resources. Click an item to zoom.
        </p>

        {/* Scrollable List of Features */}
        <div className="list-container">
          {sidebarList.length > 0 ? (
            sidebarList.map((item, index) => (
              <div 
                key={item.objectId || index} 
                onClick={() => handleCardClick(item)}
                className="card-item"
              >
                <h4 className="card-title">{item.name}</h4>
                <span className="card-badge">{item.categoryLabel}</span>
                
                <p className="card-text">📍 {item.address}, {item.city} {item.zip}</p>
                {item.phone && <p className="card-text">📞 {item.phone}</p>}
                
                {item.url && (
                   <p className="card-link-container">
                     <a 
                        href={item.url} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        onClick={(e) => e.stopPropagation()} 
                        className="card-link"
                     >
                       Visit Website 🔗
                     </a>
                   </p>
                )}
              </div>
            ))
          ) : (
            <p className="empty-message">No resources found for this category.</p>
          )}
        </div>
      </div>

      {/* Map Container */}
      <div ref={mapDiv} className="map-container" />
    </div>
  );
};

export default MyJuntoMap;