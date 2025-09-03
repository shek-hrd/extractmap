class PragueTransitMap {
    constructor() {
        this.routes = [];
        this.stops = [];
        this.selectedRoute = null;
        this.selectedStop = null;
        this.currentView = 'vector';
        this.zoomLevel = 1;
        this.panX = 0;
        this.panY = 0;
        this.isDragging = false;
        this.lastMousePos = { x: 0, y: 0 };
        
        this.init();
    }

    async init() {
        this.setupEventListeners();
        await this.loadGTFSData();
        this.setupStationInteractions();
        this.hideLoading();
        this.updateStatus('Map loaded successfully');
    }

    setupEventListeners() {
        // View toggle buttons
        document.getElementById('viewPdfBtn').addEventListener('click', () => this.switchView('pdf'));
        document.getElementById('viewVectorBtn').addEventListener('click', () => this.switchView('vector'));
        
        // Map controls
        document.getElementById('zoomInBtn').addEventListener('click', () => this.zoomIn());
        document.getElementById('zoomOutBtn').addEventListener('click', () => this.zoomOut());
        document.getElementById('resetViewBtn').addEventListener('click', () => this.resetView());
        document.getElementById('locateBtn').addEventListener('click', () => this.centerOnPrague());
        
        // Sidebar toggle
        document.getElementById('toggleSidebar').addEventListener('click', () => this.toggleSidebar());
        
        // Search functionality
        document.getElementById('searchBox').addEventListener('input', (e) => this.handleSearch(e.target.value));
        
        // Fullscreen
        document.getElementById('fullscreenBtn').addEventListener('click', () => this.toggleFullscreen());
        
        // Map interaction
        const vectorMap = document.getElementById('vectorMap');
        vectorMap.addEventListener('mousedown', (e) => this.startDrag(e));
        vectorMap.addEventListener('mousemove', (e) => this.handleDrag(e));
        vectorMap.addEventListener('mouseup', () => this.endDrag());
        vectorMap.addEventListener('wheel', (e) => this.handleWheel(e));
        vectorMap.addEventListener('mousemove', (e) => this.updateCoordinates(e));
        
        // Prevent context menu
        vectorMap.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    async loadGTFSData() {
        try {
            // Load routes
            const routesResponse = await fetch('/api/routes');
            if (routesResponse.ok) {
                this.routes = await routesResponse.json();
                this.renderRoutes();
            }
            
            // Load stops
            const stopsResponse = await fetch('/api/stops');
            if (stopsResponse.ok) {
                this.stops = await stopsResponse.json();
                this.renderStops();
            }
        } catch (error) {
            console.error('Error loading GTFS data:', error);
            this.updateStatus('Error loading transit data');
        }
    }

    renderRoutes() {
        const routeList = document.getElementById('routeList');
        if (!this.routes.length) {
            routeList.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No routes data available</div>';
            return;
        }

        routeList.innerHTML = this.routes.map(route => `
            <div class="route-item" data-route-id="${route.route_id}" onclick="transitMap.selectRoute('${route.route_id}')">
                <div class="route-name">${route.route_short_name || route.route_long_name}</div>
                <div class="route-type">${this.getRouteTypeName(route.route_type)}</div>
            </div>
        `).join('');
    }

    renderStops() {
        const stopList = document.getElementById('stopList');
        if (!this.stops.length) {
            stopList.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No stops data available</div>';
            return;
        }

        // Show first 50 stops to avoid overwhelming the UI
        const displayStops = this.stops.slice(0, 50);
        stopList.innerHTML = displayStops.map(stop => `
            <div class="stop-item" data-stop-id="${stop.stop_id}" onclick="transitMap.selectStop('${stop.stop_id}')">
                <div class="stop-name">${stop.stop_name}</div>
                <div class="stop-id">ID: ${stop.stop_id}</div>
            </div>
        `).join('');
    }

    getRouteTypeName(routeType) {
        const types = {
            0: 'Tram',
            1: 'Metro',
            2: 'Train',
            3: 'Bus',
            4: 'Ferry',
            5: 'Cable Car',
            6: 'Gondola',
            7: 'Funicular'
        };
        return types[routeType] || 'Unknown';
    }

    selectRoute(routeId) {
        // Remove previous selection
        document.querySelectorAll('.route-item').forEach(item => item.classList.remove('active'));
        
        // Add selection to clicked item
        const routeElement = document.querySelector(`[data-route-id="${routeId}"]`);
        if (routeElement) {
            routeElement.classList.add('active');
        }
        
        this.selectedRoute = routeId;
        this.highlightRouteOnMap(routeId);
        this.updateStatus(`Selected route: ${routeId}`);
    }

    selectStop(stopId) {
        // Remove previous selection
        document.querySelectorAll('.stop-item').forEach(item => item.classList.remove('highlighted'));
        
        // Add selection to clicked item
        const stopElement = document.querySelector(`[data-stop-id="${stopId}"]`);
        if (stopElement) {
            stopElement.classList.add('highlighted');
        }
        
        this.selectedStop = stopId;
        this.highlightStopOnMap(stopId);
        
        const stop = this.stops.find(s => s.stop_id === stopId);
        if (stop) {
            this.updateStatus(`Selected stop: ${stop.stop_name}`);
        }
    }

    highlightRouteOnMap(routeId) {
        // This would integrate with actual GTFS shapes data
        // For now, we'll add visual feedback to the existing routes
        const route = this.routes.find(r => r.route_id === routeId);
        if (!route) return;

        // Add highlighting effect to corresponding map elements
        const routeType = this.getRouteTypeName(route.route_type).toLowerCase();
        const mapElements = document.querySelectorAll(`#${routeType}Lines path, #${routeType}Lines circle`);
        
        // Reset all route highlights
        document.querySelectorAll('.route-highlight').forEach(el => el.classList.remove('route-highlight'));
        
        // Add highlight to selected route type
        mapElements.forEach(el => {
            el.style.filter = 'url(#glow)';
            el.style.opacity = '1';
            el.classList.add('route-highlight');
        });
    }

    highlightStopOnMap(stopId) {
        const stop = this.stops.find(s => s.stop_id === stopId);
        if (!stop) return;

        // Convert GPS coordinates to SVG coordinates (simplified)
        const x = this.gpsToSvgX(stop.stop_lon);
        const y = this.gpsToSvgY(stop.stop_lat);

        // Remove previous stop highlights
        document.querySelectorAll('.stop-highlight').forEach(el => el.remove());

        // Add new stop highlight
        const highlight = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        highlight.setAttribute('cx', x);
        highlight.setAttribute('cy', y);
        highlight.setAttribute('r', '15');
        highlight.setAttribute('fill', 'none');
        highlight.setAttribute('stroke', '#ff6b6b');
        highlight.setAttribute('stroke-width', '3');
        highlight.setAttribute('class', 'stop-highlight');
        highlight.style.animation = 'pulse 2s infinite';

        document.getElementById('interactiveElements').appendChild(highlight);

        // Add CSS animation if not exists
        if (!document.querySelector('#pulseAnimation')) {
            const style = document.createElement('style');
            style.id = 'pulseAnimation';
            style.textContent = `
                @keyframes pulse {
                    0% { opacity: 1; transform: scale(1); }
                    50% { opacity: 0.5; transform: scale(1.2); }
                    100% { opacity: 1; transform: scale(1); }
                }
            `;
            document.head.appendChild(style);
        }
    }

    gpsToSvgX(longitude) {
        // Prague longitude range approximately 14.2 to 14.7
        // Map to SVG width 0 to 1000
        const minLon = 14.2;
        const maxLon = 14.7;
        return ((longitude - minLon) / (maxLon - minLon)) * 1000;
    }

    gpsToSvgY(latitude) {
        // Prague latitude range approximately 49.9 to 50.2
        // Map to SVG height 0 to 800 (inverted)
        const minLat = 49.9;
        const maxLat = 50.2;
        return 800 - ((latitude - minLat) / (maxLat - minLat)) * 800;
    }

    handleSearch(query) {
        if (!query.trim()) {
            this.renderRoutes();
            this.renderStops();
            return;
        }

        const filteredRoutes = this.routes.filter(route => 
            (route.route_short_name && route.route_short_name.toLowerCase().includes(query.toLowerCase())) ||
            (route.route_long_name && route.route_long_name.toLowerCase().includes(query.toLowerCase()))
        );

        const filteredStops = this.stops.filter(stop =>
            stop.stop_name.toLowerCase().includes(query.toLowerCase()) ||
            stop.stop_id.toLowerCase().includes(query.toLowerCase())
        );

        // Update route list
        const routeList = document.getElementById('routeList');
        if (filteredRoutes.length) {
            routeList.innerHTML = filteredRoutes.map(route => `
                <div class="route-item" data-route-id="${route.route_id}" onclick="transitMap.selectRoute('${route.route_id}')">
                    <div class="route-name">${route.route_short_name || route.route_long_name}</div>
                    <div class="route-type">${this.getRouteTypeName(route.route_type)}</div>
                </div>
            `).join('');
        } else {
            routeList.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No routes found</div>';
        }

        // Update stop list
        const stopList = document.getElementById('stopList');
        if (filteredStops.length) {
            const displayStops = filteredStops.slice(0, 20); // Limit search results
            stopList.innerHTML = displayStops.map(stop => `
                <div class="stop-item" data-stop-id="${stop.stop_id}" onclick="transitMap.selectStop('${stop.stop_id}')">
                    <div class="stop-name">${stop.stop_name}</div>
                    <div class="stop-id">ID: ${stop.stop_id}</div>
                </div>
            `).join('');
        } else {
            stopList.innerHTML = '<div style="padding: 20px; text-align: center; color: #666;">No stops found</div>';
        }
    }

    switchView(view) {
        const pdfViewer = document.getElementById('pdfViewer');
        const vectorMap = document.getElementById('vectorMap');
        const pdfBtn = document.getElementById('viewPdfBtn');
        const vectorBtn = document.getElementById('viewVectorBtn');

        if (view === 'pdf') {
            pdfViewer.style.display = 'block';
            vectorMap.style.display = 'none';
            pdfBtn.classList.add('active');
            vectorBtn.classList.remove('active');
            this.currentView = 'pdf';
            this.updateStatus('Viewing PDF map');
        } else {
            pdfViewer.style.display = 'none';
            vectorMap.style.display = 'block';
            pdfBtn.classList.remove('active');
            vectorBtn.classList.add('active');
            this.currentView = 'vector';
            this.updateStatus('Viewing vector map');
            
            // Initialize realistic vector map if not already done
            if (!this.realisticMapInitialized) {
                this.initRealisticVectorMap();
                this.realisticMapInitialized = true;
            }
        }
    }

    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        const toggleBtn = document.getElementById('toggleSidebar');
        
        sidebar.classList.toggle('collapsed');
        toggleBtn.innerHTML = sidebar.classList.contains('collapsed') ? '›' : '‹';
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    }

    // Map interaction methods
    startDrag(e) {
        if (this.currentView !== 'vector') return;
        this.isDragging = true;
        this.lastMousePos = { x: e.clientX, y: e.clientY };
        document.getElementById('vectorMap').style.cursor = 'grabbing';
    }

    handleDrag(e) {
        if (!this.isDragging || this.currentView !== 'vector') return;
        
        const deltaX = e.clientX - this.lastMousePos.x;
        const deltaY = e.clientY - this.lastMousePos.y;
        
        this.panX += deltaX;
        this.panY += deltaY;
        
        this.updateMapTransform();
        
        this.lastMousePos = { x: e.clientX, y: e.clientY };
    }

    endDrag() {
        this.isDragging = false;
        document.getElementById('vectorMap').style.cursor = 'grab';
    }

    handleWheel(e) {
        if (this.currentView !== 'vector') return;
        e.preventDefault();
        
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        this.zoomLevel *= delta;
        this.zoomLevel = Math.max(0.5, Math.min(5, this.zoomLevel));
        
        this.updateMapTransform();
    }

    zoomIn() {
        this.zoomLevel *= 1.2;
        this.zoomLevel = Math.min(5, this.zoomLevel);
        this.updateMapTransform();
    }

    zoomOut() {
        this.zoomLevel *= 0.8;
        this.zoomLevel = Math.max(0.5, this.zoomLevel);
        this.updateMapTransform();
    }

    resetView() {
        this.zoomLevel = 1;
        this.panX = 0;
        this.panY = 0;
        this.updateMapTransform();
        this.updateStatus('View reset');
    }

    centerOnPrague() {
        // Center on Prague coordinates
        this.panX = 0;
        this.panY = 0;
        this.zoomLevel = 1.2;
        this.updateMapTransform();
        this.updateStatus('Centered on Prague');
    }

    updateMapTransform() {
        const vectorMap = document.getElementById('vectorMap');
        vectorMap.style.transform = `translate(${this.panX}px, ${this.panY}px) scale(${this.zoomLevel})`;
    }

    updateCoordinates(e) {
        if (this.currentView !== 'vector') return;
        
        const rect = e.target.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // Convert to approximate GPS coordinates
        const lon = 14.2 + (x / rect.width) * 0.5;
        const lat = 50.2 - (y / rect.height) * 0.3;
        
        document.getElementById('coordinates').textContent = 
            `Coordinates: ${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    }

    updateStatus(message) {
        document.getElementById('statusText').textContent = message;
    }

    hideLoading() {
        const loading = document.getElementById('mapLoading');
        if (loading) {
            loading.style.display = 'none';
        }
    }

    setupStationInteractions() {
        // Add hover effects and tooltips to metro stations
        const stations = document.querySelectorAll('.metro-station, .transfer-station');
        const tooltip = document.getElementById('stationTooltip');

        stations.forEach(station => {
            station.addEventListener('mouseenter', (e) => {
                const stationId = e.target.getAttribute('data-station');
                if (stationId) {
                    const stationName = this.getStationName(stationId);
                    this.showTooltip(e, stationName);
                }
            });

            station.addEventListener('mouseleave', () => {
                this.hideTooltip();
            });

            station.addEventListener('mousemove', (e) => {
                this.updateTooltipPosition(e);
            });

            station.addEventListener('click', (e) => {
                const stationId = e.target.getAttribute('data-station');
                if (stationId) {
                    this.selectStationById(stationId);
                }
            });
        });
    }

    getStationName(stationId) {
        // Convert station ID to readable name
        const stationNames = {
            'nemocnice-motol': 'Nemocnice Motol',
            'petriny': 'Petřiny',
            'nadrazi-veleslavin': 'Nádraží Veleslavín',
            'borislavka': 'Bořislavka',
            'dejvicka': 'Dejvická',
            'hradcanska': 'Hradčanská',
            'malostranska': 'Malostranská',
            'staromestska': 'Staroměstská',
            'mustek': 'Můstek',
            'muzeum': 'Muzeum',
            'namesti-miru': 'Náměstí Míru',
            'jiriho-z-podebrad': 'Jiřího z Poděbrad',
            'flora': 'Flora',
            'zelivskeho': 'Želivského',
            'strasnicka': 'Strašnická',
            'skalka': 'Skalka',
            'depo-hostivar': 'Depo Hostivař',
            'cerny-most': 'Černý Most',
            'rajska-zahrada': 'Rajská zahrada',
            'hloubetin': 'Hloubětín',
            'kolbenova': 'Kolbenova',
            'vysocanska': 'Vysočanská',
            'ceskomoravska': 'Českomoravská',
            'palmovka': 'Palmovka',
            'florenc': 'Florenc',
            'namesti-republiky': 'Náměstí Republiky',
            'karlovo-namesti': 'Karlovo náměstí',
            'andel': 'Anděl',
            'smichovske-nadrazi': 'Smíchovské nádraží',
            'radlicka': 'Radlická',
            'jinonice': 'Jinonice',
            'nove-butovice': 'Nové Butovice',
            'zlicin': 'Zličín',
            'letnany': 'Letňany',
            'prosek': 'Prosek',
            'strizkov': 'Střížkov',
            'ladvi': 'Ládví',
            'kobylisy': 'Kobylisy',
            'vltavska': 'Vltavská',
            'i-p-pavlova': 'I. P. Pavlova',
            'vysehrad': 'Vyšehrad',
            'prazske-povstani': 'Pražského povstání',
            'pankrac': 'Pankrác',
            'budejovicka': 'Budějovická',
            'kacerov': 'Kačerov',
            'haje': 'Háje'
        };
        return stationNames[stationId] || stationId.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }

    showTooltip(event, text) {
        const tooltip = document.getElementById('stationTooltip');
        tooltip.textContent = text;
        tooltip.classList.add('visible');
        this.updateTooltipPosition(event);
    }

    hideTooltip() {
        const tooltip = document.getElementById('stationTooltip');
        tooltip.classList.remove('visible');
    }

    updateTooltipPosition(event) {
        const tooltip = document.getElementById('stationTooltip');
        const rect = document.getElementById('vectorMap').getBoundingClientRect();
        
        tooltip.style.left = (event.clientX - rect.left + 10) + 'px';
        tooltip.style.top = (event.clientY - rect.top - 30) + 'px';
    }

    selectStationById(stationId) {
        // Find the station in our stops data
        const station = this.stops.find(s => s.stop_id === stationId);
        if (station) {
            this.selectStop(stationId);
        } else {
            // If not found in stops, create a temporary station entry
            const stationName = this.getStationName(stationId);
            this.updateStatus(`Selected station: ${stationName}`);
        }
    }

    initRealisticVectorMap() {
        // Clear existing map content
        const vectorMap = document.getElementById('vectorMap');
        vectorMap.innerHTML = '';
        
        // Initialize the realistic map
        if (typeof RealisticTransitMap !== 'undefined') {
            this.realisticMap = new RealisticTransitMap();
            this.realisticMap.init();
        } else {
            console.warn('RealisticTransitMap not loaded, falling back to basic map');
            this.createBasicVectorMap();
        }
    }

    createBasicVectorMap() {
        // Fallback basic vector map implementation
        const vectorMap = document.getElementById('vectorMap');
        vectorMap.innerHTML = '<div style="padding: 20px; text-align: center;">Loading realistic map...</div>';
    }
}

// Initialize the map when the page loads
let transitMap;
document.addEventListener('DOMContentLoaded', () => {
    transitMap = new PragueTransitMap();
});

// Add comprehensive Prague transit data if GTFS data is not available
window.addEventListener('load', () => {
    setTimeout(() => {
        if (!transitMap.routes.length) {
            // Add comprehensive route data based on Prague's actual transit system
            transitMap.routes = [
                // Metro Lines
                { route_id: 'A', route_short_name: 'A', route_long_name: 'Metro Line A (Green)', route_type: 1, route_color: '#00a651' },
                { route_id: 'B', route_short_name: 'B', route_long_name: 'Metro Line B (Yellow)', route_type: 1, route_color: '#ffcd00' },
                { route_id: 'C', route_short_name: 'C', route_long_name: 'Metro Line C (Red)', route_type: 1, route_color: '#e4002b' },
                
                // Major Tram Lines
                { route_id: '1', route_short_name: '1', route_long_name: 'Tram 1', route_type: 0, route_color: '#3498db' },
                { route_id: '2', route_short_name: '2', route_long_name: 'Tram 2', route_type: 0, route_color: '#3498db' },
                { route_id: '3', route_short_name: '3', route_long_name: 'Tram 3', route_type: 0, route_color: '#3498db' },
                { route_id: '4', route_short_name: '4', route_long_name: 'Tram 4', route_type: 0, route_color: '#3498db' },
                { route_id: '5', route_short_name: '5', route_long_name: 'Tram 5', route_type: 0, route_color: '#3498db' },
                { route_id: '6', route_short_name: '6', route_long_name: 'Tram 6', route_type: 0, route_color: '#3498db' },
                { route_id: '7', route_short_name: '7', route_long_name: 'Tram 7', route_type: 0, route_color: '#3498db' },
                { route_id: '8', route_short_name: '8', route_long_name: 'Tram 8', route_type: 0, route_color: '#3498db' },
                { route_id: '9', route_short_name: '9', route_long_name: 'Tram 9', route_type: 0, route_color: '#3498db' },
                { route_id: '10', route_short_name: '10', route_long_name: 'Tram 10', route_type: 0, route_color: '#3498db' },
                { route_id: '11', route_short_name: '11', route_long_name: 'Tram 11', route_type: 0, route_color: '#3498db' },
                { route_id: '12', route_short_name: '12', route_long_name: 'Tram 12', route_type: 0, route_color: '#3498db' },
                { route_id: '13', route_short_name: '13', route_long_name: 'Tram 13', route_type: 0, route_color: '#3498db' },
                { route_id: '14', route_short_name: '14', route_long_name: 'Tram 14', route_type: 0, route_color: '#3498db' },
                { route_id: '15', route_short_name: '15', route_long_name: 'Tram 15', route_type: 0, route_color: '#3498db' },
                { route_id: '16', route_short_name: '16', route_long_name: 'Tram 16', route_type: 0, route_color: '#3498db' },
                { route_id: '17', route_short_name: '17', route_long_name: 'Tram 17', route_type: 0, route_color: '#3498db' },
                { route_id: '18', route_short_name: '18', route_long_name: 'Tram 18', route_type: 0, route_color: '#3498db' },
                { route_id: '19', route_short_name: '19', route_long_name: 'Tram 19', route_type: 0, route_color: '#3498db' },
                { route_id: '20', route_short_name: '20', route_long_name: 'Tram 20', route_type: 0, route_color: '#3498db' },
                { route_id: '21', route_short_name: '21', route_long_name: 'Tram 21', route_type: 0, route_color: '#3498db' },
                { route_id: '22', route_short_name: '22', route_long_name: 'Tram 22', route_type: 0, route_color: '#3498db' },
                { route_id: '23', route_short_name: '23', route_long_name: 'Tram 23', route_type: 0, route_color: '#3498db' },
                { route_id: '24', route_short_name: '24', route_long_name: 'Tram 24', route_type: 0, route_color: '#3498db' },
                { route_id: '25', route_short_name: '25', route_long_name: 'Tram 25', route_type: 0, route_color: '#3498db' },
                { route_id: '26', route_short_name: '26', route_long_name: 'Tram 26', route_type: 0, route_color: '#3498db' },
                { route_id: '31', route_short_name: '31', route_long_name: 'Tram 31', route_type: 0, route_color: '#3498db' },
                { route_id: '36', route_short_name: '36', route_long_name: 'Tram 36', route_type: 0, route_color: '#3498db' },
                { route_id: '37', route_short_name: '37', route_long_name: 'Tram 37', route_type: 0, route_color: '#3498db' },
                { route_id: 'XC', route_short_name: 'XC', route_long_name: 'Tram XC', route_type: 0, route_color: '#3498db' },
                { route_id: '90', route_short_name: '90', route_long_name: 'Tram 90', route_type: 0, route_color: '#3498db' },
                { route_id: '91', route_short_name: '91', route_long_name: 'Tram 91', route_type: 0, route_color: '#3498db' },
                { route_id: '92', route_short_name: '92', route_long_name: 'Tram 92', route_type: 0, route_color: '#3498db' },
                { route_id: '93', route_short_name: '93', route_long_name: 'Tram 93', route_type: 0, route_color: '#3498db' },
                { route_id: '94', route_short_name: '94', route_long_name: 'Tram 94', route_type: 0, route_color: '#3498db' },
                { route_id: '95', route_short_name: '95', route_long_name: 'Tram 95', route_type: 0, route_color: '#3498db' },
                { route_id: '96', route_short_name: '96', route_long_name: 'Tram 96', route_type: 0, route_color: '#3498db' },
                { route_id: '97', route_short_name: '97', route_long_name: 'Tram 97', route_type: 0, route_color: '#3498db' },
                { route_id: '98', route_short_name: '98', route_long_name: 'Tram 98', route_type: 0, route_color: '#3498db' },
                { route_id: '99', route_short_name: '99', route_long_name: 'Tram 99', route_type: 0, route_color: '#3498db' },
                
                // Unknown routes
                { route_id: '58', route_short_name: '58', route_long_name: 'Route 58', route_type: 4, route_color: '#9b59b6' },
                { route_id: '59', route_short_name: '59', route_long_name: 'Route 59', route_type: 4, route_color: '#9b59b6' },
                
                // Major Bus Lines (sample)
                { route_id: '100', route_short_name: '100', route_long_name: 'Bus 100 (Airport)', route_type: 3, route_color: '#2ecc71' },
                { route_id: '101', route_short_name: '101', route_long_name: 'Bus 101', route_type: 3, route_color: '#2ecc71' },
                { route_id: '102', route_short_name: '102', route_long_name: 'Bus 102', route_type: 3, route_color: '#2ecc71' },
                { route_id: '104', route_short_name: '104', route_long_name: 'Bus 104', route_type: 3, route_color: '#2ecc71' },
                { route_id: '105', route_short_name: '105', route_long_name: 'Bus 105', route_type: 3, route_color: '#2ecc71' },
                { route_id: '106', route_short_name: '106', route_long_name: 'Bus 106', route_type: 3, route_color: '#2ecc71' },
                { route_id: '107', route_short_name: '107', route_long_name: 'Bus 107', route_type: 3, route_color: '#2ecc71' },
                { route_id: '108', route_short_name: '108', route_long_name: 'Bus 108', route_type: 3, route_color: '#2ecc71' },
                { route_id: '109', route_short_name: '109', route_long_name: 'Bus 109', route_type: 3, route_color: '#2ecc71' },
                { route_id: '111', route_short_name: '111', route_long_name: 'Bus 111', route_type: 3, route_color: '#2ecc71' },
                { route_id: '112', route_short_name: '112', route_long_name: 'Bus 112', route_type: 3, route_color: '#2ecc71' },
                { route_id: '113', route_short_name: '113', route_long_name: 'Bus 113', route_type: 3, route_color: '#2ecc71' },
                { route_id: '116', route_short_name: '116', route_long_name: 'Bus 116', route_type: 3, route_color: '#2ecc71' },
                { route_id: '118', route_short_name: '118', route_long_name: 'Bus 118', route_type: 3, route_color: '#2ecc71' },
                { route_id: '119', route_short_name: '119', route_long_name: 'Bus 119 (Airport)', route_type: 3, route_color: '#2ecc71' },
                { route_id: '120', route_short_name: '120', route_long_name: 'Bus 120', route_type: 3, route_color: '#2ecc71' },
                { route_id: 'AE', route_short_name: 'AE', route_long_name: 'Airport Express', route_type: 3, route_color: '#2ecc71' }
            ];
            transitMap.renderRoutes();
        }

        if (!transitMap.stops.length) {
            // Add key metro stations and important stops
            transitMap.stops = [
                // Metro A stations (key ones)
                { stop_id: 'nemocnice-motol', stop_name: 'Nemocnice Motol', stop_lat: 50.0667, stop_lon: 14.3000 },
                { stop_id: 'nadrazi-veleslavin', stop_name: 'Nádraží Veleslavín', stop_lat: 50.0889, stop_lon: 14.3333 },
                { stop_id: 'dejvicka', stop_name: 'Dejvická', stop_lat: 50.0972, stop_lon: 14.3667 },
                { stop_id: 'hradcanska', stop_name: 'Hradčanská', stop_lat: 50.0944, stop_lon: 14.3833 },
                { stop_id: 'malostranska', stop_name: 'Malostranská', stop_lat: 50.0889, stop_lon: 14.4000 },
                { stop_id: 'staromestska', stop_name: 'Staroměstská', stop_lat: 50.0833, stop_lon: 14.4167 },
                { stop_id: 'mustek', stop_name: 'Můstek', stop_lat: 50.0836, stop_lon: 14.4242 },
                { stop_id: 'muzeum', stop_name: 'Muzeum', stop_lat: 50.0796, stop_lon: 14.4314 },
                { stop_id: 'namesti-miru', stop_name: 'Náměstí Míru', stop_lat: 50.0755, stop_lon: 14.4378 },
                { stop_id: 'jiriho-z-podebrad', stop_name: 'Jiřího z Poděbrad', stop_lat: 50.0722, stop_lon: 14.4500 },
                { stop_id: 'flora', stop_name: 'Flora', stop_lat: 50.0750, stop_lon: 14.4667 },
                { stop_id: 'depo-hostivar', stop_name: 'Depo Hostivař', stop_lat: 50.0861, stop_lon: 14.5333 },
                
                // Metro B stations (key ones)
                { stop_id: 'cerny-most', stop_name: 'Černý Most', stop_lat: 50.1111, stop_lon: 14.5833 },
                { stop_id: 'palmovka', stop_name: 'Palmovka', stop_lat: 50.0778, stop_lon: 14.4833 },
                { stop_id: 'florenc', stop_name: 'Florenc', stop_lat: 50.0611, stop_lon: 14.4333 },
                { stop_id: 'namesti-republiky', stop_name: 'Náměstí Republiky', stop_lat: 50.0556, stop_lon: 14.4167 },
                { stop_id: 'karlovo-namesti', stop_name: 'Karlovo náměstí', stop_lat: 50.0500, stop_lon: 14.4000 },
                { stop_id: 'andel', stop_name: 'Anděl', stop_lat: 50.0389, stop_lon: 14.3667 },
                { stop_id: 'smichovske-nadrazi', stop_name: 'Smíchovské nádraží', stop_lat: 50.0333, stop_lon: 14.3500 },
                { stop_id: 'zlicin', stop_name: 'Zličín', stop_lat: 49.9889, stop_lon: 14.2167 },
                
                // Metro C stations (key ones)
                { stop_id: 'letnany', stop_name: 'Letňany', stop_lat: 50.1167, stop_lon: 14.5167 },
                { stop_id: 'nadrazi-holesovice', stop_name: 'Nádraží Holešovice', stop_lat: 50.0889, stop_lon: 14.4333 },
                { stop_id: 'vltavska', stop_name: 'Vltavská', stop_lat: 50.0833, stop_lon: 14.4167 },
                { stop_id: 'i-p-pavlova', stop_name: 'I. P. Pavlova', stop_lat: 50.0722, stop_lon: 14.4167 },
                { stop_id: 'vysehrad', stop_name: 'Vyšehrad', stop_lat: 50.0667, stop_lon: 14.4167 },
                { stop_id: 'pankrac', stop_name: 'Pankrác', stop_lat: 50.0556, stop_lon: 14.4167 },
                { stop_id: 'budejovicka', stop_name: 'Budějovická', stop_lat: 50.0500, stop_lon: 14.4167 },
                { stop_id: 'haje', stop_name: 'Háje', stop_lat: 50.0222, stop_lon: 14.4167 },
                
                // Important landmarks and tram stops
                { stop_id: 'wenceslas-square', stop_name: 'Václavské náměstí', stop_lat: 50.0813, stop_lon: 14.4267 },
                { stop_id: 'old-town-square', stop_name: 'Staroměstské náměstí', stop_lat: 50.0875, stop_lon: 14.4213 },
                { stop_id: 'charles-square', stop_name: 'Karlovo náměstí', stop_lat: 50.0756, stop_lon: 14.4178 },
                { stop_id: 'prague-castle', stop_name: 'Pražský hrad', stop_lat: 50.0911, stop_lon: 14.4016 }
            ];
            transitMap.renderStops();
        }
    }, 1000);
});