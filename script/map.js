// ====================== map.js Solo Full Perbaikan ======================

// 1. Inisialisasi peta
var map = L.map('map');
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

// 2. Layer café, marker cluster, heatmap
var cafeLayer = L.geoJSON();
var markers = L.markerClusterGroup({ zIndexOffset: 250, disableClusteringAtZoom: 17 });
var heatmapLayer = L.heatLayer([], { radius: 25, blur: 15, maxZoom: 15 });

// 3. Fungsi generateStarRating global
function generateStarRating(score,color){
  var full = Math.floor(score);
  var half = (score-full>=0.5)?1:0;
  var empty = 5-full-half;
  var html='';
  for(var i=0;i<full;i++) html+=`<i class="fas fa-star" style="color:${color}"></i>`;
  if(half) html+=`<i class="fas fa-star-half-alt" style="color:${color}"></i>`;
  for(var j=0;j<empty;j++) html+=`<i class="far fa-star" style="color:${color}"></i>`;
  return html;
}

// 4. Geolocate control
L.control.locate({
  position: 'bottomright',
  drawCircle: true,
  follow: true,
  setView: true,
  keepCurrentZoomLevel: false,
  markerStyle: { weight: 1, opacity: 0.8, fillOpacity: 0.8 },
  circleStyle: { weight: 1, clickable: false },
  icon: 'fas fa-crosshairs',
  metric: true,
  strings: { title: 'Click for Your Location', popup: "You're here. Accuracy {distance} {unit}" },
  locateOptions: { maxZoom: 16, watch: true, enableHighAccuracy: true }
}).addTo(map);

// ====================== Load GeoJSON Solo ======================
fetch('data/clean_cafe_solo.geojson')
.then(res => res.json())
.then(data => {
  cafeLayer.addData(data);

  // Tambahkan ke heatmap
  data.features.forEach(f => {
    var coords = f.geometry.coordinates;
    heatmapLayer.addLatLng([coords[1], coords[0]]);
  });
  map.addLayer(heatmapLayer);

  // Popup & marker
  cafeLayer.eachLayer(layer=>{
    // Ambil totalScore aman → replace ',' jadi '.' lalu parse
    var rawScore = layer.feature.properties.totalScore;
    var score = (rawScore===null || rawScore===undefined || rawScore==="" || rawScore==="null") ? 0 :
                Math.round(Number(String(rawScore).replace(',', '.'))*2)/2;
    var reviews = layer.feature.properties.reviewsCou || 0;

    var starRating = generateStarRating(score,'orange');

    var popupContent = `
      <div class="custom-popup">
        <h1 class="popup-title">Nama Cafe:</h1>
        <h2 class="popup-text">${layer.feature.properties.title}</h2>
        <hr>
        <div class="button-container">
          <a href="${layer.feature.properties.url}" target="_blank" class="popup-button">
            <img src="dist/images/gmaps.png" class="button-icon"> Google Maps
          </a>
        </div>
        <p class="popup-text"><b>Rating:</b> ${starRating}</p>
        <p class="popup-text"><b>Jumlah Review:</b> ${reviews}</p>
        <p class="popup-text"><b>Website:</b>${layer.feature.properties.website?` <a href="${layer.feature.properties.website}" target="_blank">Visit Website</a>`:' -'}</p>
      </div>`;
    layer.bindPopup(popupContent,{closeButton:true});
  });

  map.fitBounds(cafeLayer.getBounds());
  addMarkerLayer();
  updateTable();

  map.on('moveend',function(){
    if(map.getZoom()<16){
      if(!map.hasLayer(heatmapLayer)) map.addLayer(heatmapLayer);
      if(map.hasLayer(markers)) map.removeLayer(markers);
    }else{
      if(map.hasLayer(heatmapLayer)) map.removeLayer(heatmapLayer);
      addMarkerLayer();
    }
  });
})
.catch(err=>console.error('Error loading Solo GeoJSON:',err));

// ====================== Marker Cluster ======================
function addMarkerLayer(){
  markers.clearLayers();
  cafeLayer.eachLayer(layer=>{
    var icon=L.AwesomeMarkers.icon({icon:'mug-hot', markerColor:'cadetblue', prefix:'fa'});
    layer.setIcon(icon);
    markers.addLayer(layer);
  });
  map.addLayer(markers);
}

// ====================== Sidebar toggle ======================
var sidebar = document.getElementById('sidebar');
var toggleSidebarBtn = document.getElementById('toggleSidebarBtn');
var toggleIcon = document.getElementById('toggleIcon');

function adjustToggleBtnPosition(){
  var expanded = sidebar.offsetWidth + 10;
  var collapsed = 10;
  toggleSidebarBtn.style.left = sidebar.classList.contains('visible') ? expanded+'px' : collapsed+'px';
}

toggleSidebarBtn.addEventListener('click',function(){
  sidebar.classList.toggle('visible');
  toggleIcon.classList.toggle('fa-chevron-right');
  toggleIcon.classList.toggle('fa-chevron-left');
  adjustToggleBtnPosition();
});
window.addEventListener('resize', adjustToggleBtnPosition);
adjustToggleBtnPosition();

// ====================== Sidebar search ======================
document.getElementById('searchCafeInput').addEventListener('input',function(){
  var keyword=this.value.toLowerCase();
  document.querySelectorAll('#cafeTable tbody tr').forEach(row=>{
    var name=row.querySelector('td:first-child').textContent.toLowerCase();
    row.style.display=name.includes(keyword)?'table-row':'none';
  });
});

// ====================== Table update ======================
function filterFeaturesByExtent(){
  var visible=[];
  var bounds=map.getBounds();
  cafeLayer.eachLayer(layer=>{if(bounds.contains(layer.getLatLng())) visible.push(layer);});
  return visible;
}

function updateTable(){
  var tbody=document.querySelector('#cafeTable tbody');
  tbody.innerHTML='';
  var visible=filterFeaturesByExtent();
  visible.sort((a,b)=>(b.feature.properties.reviewsCou||0)-(a.feature.properties.reviewsCou||0));
  visible.forEach(layer=>{
    var info=layer.feature.properties;
    var rawScore=info.totalScore;
    var score=(rawScore===null||rawScore===undefined||rawScore===""||rawScore==="null")?0:
              Math.round(Number(String(rawScore).replace(',', '.'))*2)/2;
    var reviews=info.reviewsCou||0;
    var starIcon=generateStarRating(score,'orange');

    var row=document.createElement('tr');
    row.innerHTML=`<td>${info.title}</td>
                   <td>${score.toFixed(1)} ${starIcon}</td>
                   <td>${reviews}</td>
                   <td>${info.url?`<a href="${info.url}" target="_blank">Google Maps</a>`:'-'}</td>`;
    row.addEventListener('click',()=>zoomToFeatureOnMap(info.title));
    tbody.appendChild(row);
  });
}

// ====================== Zoom to feature ======================
function zoomToFeatureOnMap(cafeName){
  var target=null;
  cafeLayer.eachLayer(layer=>{if(layer.feature.properties.title===cafeName) target=layer;});
  if(target){ map.setView(target.getLatLng(),18); target.openPopup(); }
}

// ====================== Modal rekomendasi ======================
var cafes=[
  {name:'Naufal',cafe:'Seperdua Kopi',ig:'naufalkusumap',location:'https://maps.app.goo.gl/Qcgr3XMTLpaumBdY6'},
  {name:'Gandhi',cafe:'Headroom Coffee Heritage',ig:'gannndiii',location:'https://maps.app.goo.gl/4CPTiQvANjsbcrPc8'},
  {name:'Imam',cafe:'The Hidden Swargi Coffee Roastery',ig:'artuputra69',location:'https://goo.gl/maps/M7Bed1BAoy38sU849'}
];

function loadCards(){
  var body=document.getElementById('cardModalBody');
  body.innerHTML='';
  cafes.forEach(c=>{
    var card=document.createElement('div');
    card.className='card';
    card.style.width='200px';

    var cardBody=document.createElement('div');
    cardBody.className='card-body';

    var cardTitle=document.createElement('h4');
    cardTitle.className='card-title';

    var insta=document.createElement('a');
    insta.href='https://www.instagram.com/'+c.ig;
    insta.target='_blank';

    var icon=document.createElement('i');
    icon.className='fab fa-instagram';
    insta.appendChild(icon);
    insta.appendChild(document.createTextNode(' '+c.name));

    cardTitle.appendChild(insta);
    var cardText=document.createElement('p');
    cardText.className='card-text';
    cardText.textContent='Rekomendasi Café: '+c.cafe;

    var link=document.createElement('a');
    link.className='btn btn-primary';
    link.href=c.location;
    link.textContent='Go to '+c.cafe;

    cardBody.appendChild(cardTitle);
    cardBody.appendChild(cardText);
    cardBody.appendChild(link);
    card.appendChild(cardBody);
    body.appendChild(card);
  });
}
$('#cardModal').on('show.bs.modal',()=>loadCards());