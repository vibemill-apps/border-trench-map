// Color mapping for categories
const CATEGORY_COLORS = {
    'Trench': '#8B4513',
    'Checkpoint': '#1E90FF',
    'Barrier': '#DC143C',
    'Protest': '#FF8C00',
    'Migrant Camp': '#800080'
};

let map;
let markersLayer;
let allPoints = [];
let activePointId = null;

// Current filter state (synced with URL)
let filters = {
    category: '',
    status: '',
    search: ''
};

// Initialize everything
document.addEventListener('DOMContentLoaded', async () => {
    initMap();
    readFiltersFromURL();
    applyFiltersToUI();
    
    const isFreshLoad = window.location.search === '';
    
    const paramsFilter = new URLSearchParams();
    if (filters.category) paramsFilter.set('category', filters.category);
    if (filters.status) paramsFilter.set('status', filters.status);
    if (filters.search) paramsFilter.set('search', filters.search);
    
    try {
        const response = await fetch('/api/points?' + paramsFilter.toString());
        allPoints = await response.json();
        // Render markers without auto fitting bounds if we plan to focus on a point
        renderMapMarkers(!isFreshLoad);
        renderSidebarList();
        
        if (isFreshLoad && allPoints.length > 0) {
            const featuredPoint = allPoints.find(p => p.name.includes('Arica Trench')) || allPoints[0];
            if (featuredPoint) {
                // Short delay to let map render, then smooth pan
                setTimeout(() => {
                    panToMarker(featuredPoint.id);
                    highlightListAndMarker(featuredPoint.id);
                }, 500);
            }
        }
    } catch (error) {
        console.error('Failed to fetch points:', error);
    }
    
    attachFilterListeners();
    window.addEventListener('popstate', () => {
        readFiltersFromURL();
        applyFiltersToUI();
        fetchAndRenderPoints();
    });
});

function initMap() {
    map = L.map('map').setView([-19.0, -69.5], 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18
    }).addTo(map);
    // Create an empty marker layer; markers will be added after data fetch
    markersLayer = L.layerGroup().addTo(map);
}

function readFiltersFromURL() {
    const params = new URLSearchParams(window.location.search);
    filters.category = params.get('category') || '';
    filters.status = params.get('status') || '';
    filters.search = params.get('search') || '';
}

function applyFiltersToUI() {
    document.getElementById('category-filter').value = filters.category;
    document.getElementById('status-filter').value = filters.status;
    document.getElementById('search-input').value = filters.search;
}

function updateURL() {
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.status) params.set('status', filters.status);
    if (filters.search) params.set('search', filters.search);
    const newURL = window.location.pathname + (params.toString() ? '?' + params.toString() : '');
    if (window.location.search !== '?' + params.toString()) {
        history.pushState(null, '', newURL);
    }
}

function attachFilterListeners() {
    document.getElementById('category-filter').addEventListener('change', (e) => {
        filters.category = e.target.value;
        updateURL();
        fetchAndRenderPoints();
    });
    document.getElementById('status-filter').addEventListener('change', (e) => {
        filters.status = e.target.value;
        updateURL();
        fetchAndRenderPoints();
    });
    document.getElementById('search-input').addEventListener('input', debounce((e) => {
        filters.search = e.target.value;
        updateURL();
        fetchAndRenderPoints();
    }, 300));
    document.getElementById('clear-filters').addEventListener('click', () => {
        filters = { category: '', status: '', search: '' };
        applyFiltersToUI();
        updateURL();
        fetchAndRenderPoints();
    });
    document.getElementById('share-link').addEventListener('click', () => {
        navigator.clipboard.writeText(window.location.href).then(() => {
            const tooltip = document.getElementById('share-tooltip');
            tooltip.classList.remove('hidden');
            setTimeout(() => tooltip.classList.add('hidden'), 2000);
        });
    });
}

function debounce(func, delay) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), delay);
    };
}

async function fetchAndRenderPoints() {
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.status) params.set('status', filters.status);
    if (filters.search) params.set('search', filters.search);
    try {
        const response = await fetch('/api/points?' + params.toString());
        allPoints = await response.json();
        renderMapMarkers(true);  // always fit bounds on filter change
        renderSidebarList();
    } catch (error) {
        console.error('Failed to fetch points:', error);
    }
}

function renderMapMarkers(autoFit = true) {
    markersLayer.clearLayers();
    const bounds = [];
    allPoints.forEach(point => {
        const color = CATEGORY_COLORS[point.category] || '#3388ff';
        const marker = L.circleMarker([point.lat, point.lng], {
            radius: 8,
            fillColor: color,
            color: '#fff',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.8
        }).addTo(markersLayer);
        marker.bindPopup(`
            <strong>${point.name}</strong><br>
            <em>${point.category} – ${point.status}</em><br>
            ${point.description}<br>
            ${point.date ? '<small>Date: ' + point.date + '</small>' : ''}
        `);
        marker.pointId = point.id;
        marker.on('click', () => {
            highlightListAndMarker(point.id);
        });
        bounds.push([point.lat, point.lng]);
    });
    if (autoFit && bounds.length > 0) {
        map.fitBounds(bounds, { padding: [50, 50] });
    }
}

function renderSidebarList() {
    const listContainer = document.getElementById('points-list');
    listContainer.innerHTML = '';
    if (allPoints.length === 0) {
        listContainer.innerHTML = '<p class="empty-message">No points match the current filters.</p>';
        return;
    }
    allPoints.forEach(point => {
        const item = document.createElement('div');
        item.className = 'list-item';
        if (point.id === activePointId) item.classList.add('active');
        item.dataset.id = point.id;
        item.innerHTML = `
            <span class="list-item-color" style="background-color: ${CATEGORY_COLORS[point.category] || '#3388ff'}"></span>
            <div class="list-item-content">
                <strong>${point.name}</strong>
                <small>${point.category} · ${point.status}</small>
            </div>
        `;
        item.addEventListener('click', () => {
            panToMarker(point.id);
            highlightListAndMarker(point.id);
        });
        listContainer.appendChild(item);
    });
}

function panToMarker(pointId) {
    const point = allPoints.find(p => p.id === pointId);
    if (!point) return;
    map.setView([point.lat, point.lng], 14, { animate: true });
    markersLayer.eachLayer(marker => {
        if (marker.pointId === pointId) {
            marker.openPopup();
        }
    });
}

function highlightListAndMarker(pointId) {
    activePointId = pointId;
    // Update list highlighting
    document.querySelectorAll('.list-item').forEach(item => {
        item.classList.toggle('active', item.dataset.id == pointId);
    });
    // Scroll list item into view
    const activeItem = document.querySelector(`.list-item[data-id="${pointId}"]`);
    if (activeItem) {
        activeItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    // Highlight marker (optionally enlarge and bring to front)
    markersLayer.eachLayer(marker => {
        if (marker.pointId === pointId) {
            marker.setStyle({ radius: 12, fillOpacity: 1 });
            marker.bringToFront();
        } else {
            const originalColor = CATEGORY_COLORS[allPoints.find(p => p.id === marker.pointId)?.category] || '#3388ff';
            marker.setStyle({ radius: 8, fillOpacity: 0.8 });
        }
    });
}
