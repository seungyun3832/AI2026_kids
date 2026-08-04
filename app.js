// Global State
let allSafetyZones = [];
let filteredZones = [];
let map = null;
let markerClusterGroup = null;

// Custom Marker Icons (SVG)
function createSvgIcon(color, isCctv) {
    const iconSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 36" width="28" height="42">
            <path d="M12 0C5.37 0 0 5.37 0 12c0 9 12 24 12 24s12-15 12-24c0-6.63-5.37-12-12-12z" fill="${color}" stroke="#ffffff" stroke-width="1.5"/>
            <circle cx="12" cy="11" r="6" fill="#ffffff"/>
            ${isCctv 
                ? '<path d="M9.5 9.5h3.5v3h-3.5zM13 10.2l2.5-1.2v4l-2.5-1.2z" fill="' + color + '"/>' 
                : '<path d="M9 9l6 6M15 9l-6 6" stroke="' + color + '" stroke-width="2" stroke-linecap="round"/>'
            }
        </svg>
    `;
    return L.divIcon({
        className: 'custom-svg-marker',
        html: iconSvg,
        iconSize: [28, 42],
        iconAnchor: [14, 42],
        popupAnchor: [0, -38]
    });
}

const blueIcon = createSvgIcon('#2563eb', true);
const redIcon = createSvgIcon('#dc2626', false);

// Initialize Map
function initMap() {
    // Center map on South Korea (36.5, 127.8) with zoom level 7
    map = L.map('map', {
        center: [36.5, 127.8],
        zoom: 7,
        zoomControl: false
    });

    // Zoom control position
    L.control.zoom({ position: 'topright' }).addTo(map);

    // OpenStreetMap Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Initialize MarkerClusterGroup with custom cluster styling
    markerClusterGroup = L.markerClusterGroup({
        chunkedLoading: true,
        maxClusterRadius: 50,
        iconCreateFunction: function(cluster) {
            const markers = cluster.getAllChildMarkers();
            let blueCount = 0;
            let redCount = 0;

            markers.forEach(m => {
                if (m.options.cctvStatus === 'Y') blueCount++;
                else redCount++;
            });

            let clusterClass = 'marker-cluster-custom-mixed';
            if (redCount === 0) clusterClass = 'marker-cluster-custom-blue';
            else if (blueCount === 0) clusterClass = 'marker-cluster-custom-red';

            const count = cluster.getChildCount();
            let size = 35;
            if (count > 100) size = 45;
            if (count > 1000) size = 55;

            return L.divIcon({
                html: `<div><span>${count}</span></div>`,
                className: `${clusterClass}`,
                iconSize: L.point(size, size)
            });
        }
    });

    map.addLayer(markerClusterGroup);
}

// Load Data
async function loadData() {
    try {
        const response = await fetch('./data/safety_zones.json');
        if (!response.ok) throw new Error('Data file fetch failed');
        allSafetyZones = await response.json();
        
        console.log(`Loaded ${allSafetyZones.length} records`);

        // Populate Facility Type Checkboxes
        initFacilityTypeFilters();

        // Initial Filter & Render
        applyFilters();

        // Hide Loading Overlay
        const overlay = document.getElementById('loadingOverlay');
        overlay.style.opacity = '0';
        setTimeout(() => overlay.style.visibility = 'hidden', 400);

    } catch (err) {
        console.error('Error loading data:', err);
        alert('데이터를 로드하는 중 오류가 발생했습니다.');
    }
}

// Populate Facility Type Filter Checkboxes dynamically
function initFacilityTypeFilters() {
    const typeCounts = {};
    allSafetyZones.forEach(item => {
        const t = item.type || '기타';
        typeCounts[t] = (typeCounts[t] || 0) + 1;
    });

    const container = document.getElementById('facilityTypeGroup');
    container.innerHTML = '';

    // Sort facility types by count descending
    const sortedTypes = Object.keys(typeCounts).sort((a, b) => typeCounts[b] - typeCounts[a]);

    sortedTypes.forEach(type => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'checkbox-item';

        const label = document.createElement('label');
        
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.value = type;
        checkbox.checked = true; // default checked
        checkbox.addEventListener('change', applyFilters);

        const typeSpan = document.createElement('span');
        typeSpan.textContent = type;

        const countBadge = document.createElement('span');
        countBadge.className = 'count-badge';
        countBadge.textContent = typeCounts[type].toLocaleString();

        label.appendChild(checkbox);
        label.appendChild(typeSpan);
        itemDiv.appendChild(label);
        itemDiv.appendChild(countBadge);
        container.appendChild(itemDiv);
    });
}

// Apply Filters & Render Markers
function applyFilters() {
    // 1. CCTV Filter (ALL, Y, N)
    const selectedCctv = document.querySelector('input[name="cctvFilter"]:checked').value;

    // 2. Facility Types Selected
    const checkedTypes = Array.from(
        document.querySelectorAll('#facilityTypeGroup input[type="checkbox"]:checked')
    ).map(cb => cb.value);

    // 3. Search Query
    const searchQuery = document.getElementById('searchInput').value.trim().toLowerCase();

    // Filter Logic
    filteredZones = allSafetyZones.filter(item => {
        // CCTV Match
        if (selectedCctv !== 'ALL' && item.cctv !== selectedCctv) {
            return false;
        }

        // Facility Type Match
        if (!checkedTypes.includes(item.type)) {
            return false;
        }

        // Search Match (Facility Name or Address)
        if (searchQuery.length > 0) {
            const nameMatch = item.name && item.name.toLowerCase().includes(searchQuery);
            const addrMatch = item.address && item.address.toLowerCase().includes(searchQuery);
            const policeMatch = item.police && item.police.toLowerCase().includes(searchQuery);
            if (!nameMatch && !addrMatch && !policeMatch) {
                return false;
            }
        }

        return true;
    });

    // Update Stats Summary
    updateStats(filteredZones);

    // Render Markers on Map
    renderMarkers(filteredZones);
}

// Update Summary Statistics
function updateStats(zones) {
    const total = zones.length;
    let installed = 0;
    let missing = 0;

    zones.forEach(z => {
        if (z.cctv === 'Y') installed++;
        else missing++;
    });

    const installedRate = total > 0 ? ((installed / total) * 100).toFixed(1) : 0;
    const missingRate = total > 0 ? ((missing / total) * 100).toFixed(1) : 0;

    document.getElementById('statTotal').textContent = total.toLocaleString();
    document.getElementById('statInstalled').textContent = installed.toLocaleString();
    document.getElementById('statInstalledRate').textContent = `${installedRate}%`;
    document.getElementById('statMissing').textContent = missing.toLocaleString();
    document.getElementById('statMissingRate').textContent = `${missingRate}%`;
}

// Render Markers in Leaflet MarkerCluster
function renderMarkers(zones) {
    markerClusterGroup.clearLayers();

    const newMarkers = [];

    zones.forEach(item => {
        const isCctvInstalled = (item.cctv === 'Y');
        const icon = isCctvInstalled ? blueIcon : redIcon;

        const marker = L.marker([item.lat, item.lng], {
            icon: icon,
            cctvStatus: item.cctv
        });

        // Popup Content Construction
        const popupHtml = `
            <div class="popup-card">
                <div class="popup-header">
                    <span class="popup-tag">${escapeHtml(item.type)}</span>
                    <h3 class="popup-title">${escapeHtml(item.name)}</h3>
                </div>
                <div class="popup-body">
                    <div class="popup-info-row">
                        <i class="fa-solid fa-location-dot"></i>
                        <span class="popup-info-label">주소:</span>
                        <span class="popup-info-val">${escapeHtml(item.address)}</span>
                    </div>
                    <div class="popup-info-row">
                        <i class="fa-solid fa-road"></i>
                        <span class="popup-info-label">보호구역도로폭:</span>
                        <span class="popup-info-val">${escapeHtml(item.width)}</span>
                    </div>
                    <div class="popup-info-row">
                        <i class="fa-solid fa-building-shield"></i>
                        <span class="popup-info-label">관할경찰서:</span>
                        <span class="popup-info-val">${escapeHtml(item.police)}</span>
                    </div>
                    <div class="popup-info-row" style="margin-top: 4px;">
                        <i class="fa-solid fa-video"></i>
                        <span class="popup-info-label">CCTV 설치:</span>
                        <span class="popup-info-val">
                            ${isCctvInstalled 
                                ? `<span class="cctv-badge blue"><i class="fa-solid fa-check"></i> 설치 (${item.cctvCount}대)</span>` 
                                : `<span class="cctv-badge red"><i class="fa-solid fa-xmark"></i> 미설치</span>`
                            }
                        </span>
                    </div>
                </div>
            </div>
        `;

        marker.bindPopup(popupHtml);
        newMarkers.push(marker);
    });

    markerClusterGroup.addLayers(newMarkers);
}

// Helper: Escape HTML to prevent XSS
function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Event Listeners Setup
function setupEventListeners() {
    // CCTV Radio Filter Change
    document.querySelectorAll('input[name="cctvFilter"]').forEach(radio => {
        radio.addEventListener('change', (e) => {
            // Update active styling on radio cards
            document.querySelectorAll('.radio-card').forEach(card => card.classList.remove('active'));
            e.target.closest('.radio-card').classList.add('active');
            applyFilters();
        });
    });

    // Search Input Event (Debounced)
    const searchInput = document.getElementById('searchInput');
    const searchClear = document.getElementById('searchClear');
    let searchTimeout = null;

    searchInput.addEventListener('input', () => {
        searchClear.style.display = searchInput.value.length > 0 ? 'block' : 'none';
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(applyFilters, 250);
    });

    searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchClear.style.display = 'none';
        applyFilters();
    });

    // Select All / Deselect All Types
    document.getElementById('selectAllTypes').addEventListener('click', () => {
        document.querySelectorAll('#facilityTypeGroup input[type="checkbox"]').forEach(cb => cb.checked = true);
        applyFilters();
    });

    document.getElementById('deselectAllTypes').addEventListener('click', () => {
        document.querySelectorAll('#facilityTypeGroup input[type="checkbox"]').forEach(cb => cb.checked = false);
        applyFilters();
    });

    // Reset Filters Button
    document.getElementById('resetFiltersBtn').addEventListener('click', () => {
        // Reset CCTV radio to ALL
        const allRadio = document.querySelector('input[name="cctvFilter"][value="ALL"]');
        allRadio.checked = true;
        document.querySelectorAll('.radio-card').forEach(card => card.classList.remove('active'));
        allRadio.closest('.radio-card').classList.add('active');

        // Reset Search Input
        searchInput.value = '';
        searchClear.style.display = 'none';

        // Reset Checkboxes
        document.querySelectorAll('#facilityTypeGroup input[type="checkbox"]').forEach(cb => cb.checked = true);

        applyFilters();
    });

    // Mobile Sidebar Toggle
    const sidebar = document.getElementById('sidebar');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');

    sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });

    mobileMenuBtn.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });
}

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
    initMap();
    setupEventListeners();
    loadData();
});
