// Quick validation script to test GTFS data loading
const fs = require('fs');
const path = require('path');

function parseCSV(text) {
    const lines = text.trim().split('\n');
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim());
    const data = [];
    
    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        const row = {};
        
        headers.forEach((header, index) => {
            row[header] = values[index] ? values[index].trim().replace(/^"|"$/g, '') : '';
        });
        
        data.push(row);
    }
    
    return data;
}

async function validateGTFS() {
    const gtfsDir = path.join(__dirname, 'extracted', 'PID_GTFS');
    
    console.log('🚌 Validating GTFS Data for Detailed Prague Transit Map');
    console.log('=' .repeat(60));
    
    try {
        // Load routes
        const routesText = fs.readFileSync(path.join(gtfsDir, 'routes.txt'), 'utf8');
        const routes = parseCSV(routesText);
        console.log(`📍 Routes: ${routes.length}`);
        
        // Analyze route types
        const routeTypes = {};
        routes.forEach(route => {
            const type = route.route_type;
            if (!routeTypes[type]) routeTypes[type] = 0;
            routeTypes[type]++;
        });
        
        console.log('\n🚊 Route Type Breakdown:');
        Object.entries(routeTypes).forEach(([type, count]) => {
            const typeName = {
                '0': 'Tram',
                '1': 'Metro/Subway',
                '2': 'Rail',
                '3': 'Bus',
                '4': 'Ferry',
                '11': 'Trolleybus'
            }[type] || `Unknown (${type})`;
            console.log(`   ${typeName}: ${count} routes`);
        });
        
        // Load stops
        const stopsText = fs.readFileSync(path.join(gtfsDir, 'stops.txt'), 'utf8');
        const stops = parseCSV(stopsText);
        console.log(`\n🛑 Stops: ${stops.length}`);
        
        // Analyze stop zones
        const zoneStats = {};
        stops.forEach(stop => {
            const zone = stop.zone_id || 'Unknown';
            if (!zoneStats[zone]) zoneStats[zone] = 0;
            zoneStats[zone]++;
        });
        
        console.log('\n🗺️  Zone Distribution:');
        Object.entries(zoneStats).sort((a, b) => b[1] - a[1]).slice(0, 10).forEach(([zone, count]) => {
            console.log(`   Zone ${zone}: ${count} stops`);
        });
        
        // Load shapes - limited sample
        const shapesText = fs.readFileSync(path.join(gtfsDir, 'shapes.txt'), 'utf8');
        const shapesLines = shapesText.split('\n');
        const shapesHeader = shapesLines[0];
        const shapesSample = parseCSV([shapesHeader, ...shapesLines.slice(1, 1000)].join('\n'));
        console.log(`\n📐 Shape Points: ${shapesLines.length - 1} total (sampled 1000 for analysis)`);
        
        // Count unique shapes
        const uniqueShapes = new Set(shapesSample.map(s => s.shape_id));
        console.log(`   Unique shape IDs in sample: ${uniqueShapes.size}`);
        
        // Load trips
        const tripsText = fs.readFileSync(path.join(gtfsDir, 'trips.txt'), 'utf8');
        const trips = parseCSV(tripsText);
        console.log(`\n🚌 Trips: ${trips.length}`);
        
        // Count route-shape mappings
        const routeShapeMappings = {};
        trips.forEach(trip => {
            if (trip.route_id && trip.shape_id) {
                if (!routeShapeMappings[trip.route_id]) {
                    routeShapeMappings[trip.route_id] = new Set();
                }
                routeShapeMappings[trip.route_id].add(trip.shape_id);
            }
        });
        
        console.log(`   Routes with shape mappings: ${Object.keys(routeShapeMappings).length}`);
        
        // Sample coordinates
        const sampleCoords = shapesSample.slice(0, 5).map(s => ({
            id: s.shape_id,
            lat: parseFloat(s.shape_pt_lat),
            lon: parseFloat(s.shape_pt_lon)
        }));
        
        console.log('\n📍 Sample Coordinates:');
        sampleCoords.forEach(coord => {
            console.log(`   ${coord.id}: ${coord.lat}, ${coord.lon}`);
        });
        
        // Check coordinate bounds for Prague
        const latitudes = sampleCoords.map(c => c.lat).filter(lat => !isNaN(lat));
        const longitudes = sampleCoords.map(c => c.lon).filter(lon => !isNaN(lon));
        
        if (latitudes.length > 0 && longitudes.length > 0) {
            const bounds = {
                minLat: Math.min(...latitudes),
                maxLat: Math.max(...latitudes), 
                minLon: Math.min(...longitudes),
                maxLon: Math.max(...longitudes)
            };
            
            console.log('\n🗺️  Coordinate Bounds (sample):');
            console.log(`   Latitude: ${bounds.minLat.toFixed(6)} to ${bounds.maxLat.toFixed(6)}`);
            console.log(`   Longitude: ${bounds.minLon.toFixed(6)} to ${bounds.maxLon.toFixed(6)}`);
            
            // Check if bounds are reasonable for Prague
            const pragueLatRange = [49.9, 50.2];
            const pragueLonRange = [14.2, 14.8];
            const validPrague = bounds.minLat >= pragueLatRange[0] && bounds.maxLat <= pragueLatRange[1] &&
                              bounds.minLon >= pragueLonRange[0] && bounds.maxLon <= pragueLonRange[1];
            
            console.log(`   ✓ Coordinates appear valid for Prague: ${validPrague ? 'YES' : 'NO'}`);
        }
        
        console.log('\n✅ GTFS validation complete');
        console.log('\n🎯 Ready for detailed map rendering with:');
        console.log(`   • ${routes.filter(r => r.route_type === '1').length} metro routes`);
        console.log(`   • ${routes.filter(r => r.route_type === '0').length} tram routes`);  
        console.log(`   • ${routes.filter(r => r.route_type === '3').length} bus routes`);
        console.log(`   • ${routes.filter(r => r.route_type === '2').length} rail routes`);
        console.log(`   • ${routes.filter(r => r.route_type === '4').length} ferry routes`);
        console.log(`   • ${routes.filter(r => r.route_type === '11').length} trolleybus routes`);
        
    } catch (error) {
        console.error('❌ Error validating GTFS data:', error.message);
    }
}

// Run validation if called directly
if (require.main === module) {
    validateGTFS();
}

module.exports = { validateGTFS, parseCSV };