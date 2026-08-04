const fs = require('fs');
const path = require('path');

function parseCSVLine(line) {
    const result = [];
    let startValueIdx = 0;
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
            inQuotes = !inQuotes;
        } else if (c === ',' && !inQuotes) {
            let val = line.substring(startValueIdx, i).trim();
            if (val.startsWith('"') && val.endsWith('"')) {
                val = val.substring(1, val.length - 1).replace(/""/g, '"');
            }
            result.push(val);
            startValueIdx = i + 1;
        }
    }
    let val = line.substring(startValueIdx).trim();
    if (val.startsWith('"') && val.endsWith('"')) {
        val = val.substring(1, val.length - 1).replace(/""/g, '"');
    }
    result.push(val);
    return result;
}

function convert() {
    const csvPath = path.join(__dirname, '전국어린이보호구역표준데이터.csv');
    if (!fs.existsSync(csvPath)) {
        console.error('CSV file not found:', csvPath);
        process.exit(1);
    }

    const buf = fs.readFileSync(csvPath);
    const decoder = new TextDecoder('euc-kr');
    const text = decoder.decode(buf);
    const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);

    if (lines.length === 0) {
        console.error('CSV file is empty');
        process.exit(1);
    }

    const headers = parseCSVLine(lines[0]);
    console.log('Headers:', headers);

    const facilityTypeIdx = headers.findIndex(h => h.includes('시설종류'));
    const facilityNameIdx = headers.findIndex(h => h.includes('대상시설명'));
    const roadAddrIdx = headers.findIndex(h => h.includes('소재지도로명주소'));
    const jibunAddrIdx = headers.findIndex(h => h.includes('소재지지번주소'));
    const latIdx = headers.findIndex(h => h.includes('위도'));
    const lngIdx = headers.findIndex(h => h.includes('경도'));
    const policeIdx = headers.findIndex(h => h.includes('관할경찰서명'));
    const cctvYnIdx = headers.findIndex(h => h.includes('CCTV설치여부'));
    const cctvCountIdx = headers.findIndex(h => h.includes('CCTV설치대수'));
    const roadWidthIdx = headers.findIndex(h => h.includes('보호구역도로폭'));

    const items = [];
    let invalidCoordCount = 0;

    for (let i = 1; i < lines.length; i++) {
        const row = parseCSVLine(lines[i]);
        if (row.length < 6) continue;

        const latStr = row[latIdx];
        const lngStr = row[lngIdx];
        const lat = parseFloat(latStr);
        const lng = parseFloat(lngStr);

        // Valid lat: 33 ~ 39, lng: 124 ~ 132
        if (isNaN(lat) || isNaN(lng) || lat < 33 || lat > 39 || lng < 124 || lng > 132) {
            invalidCoordCount++;
            continue;
        }

        const type = (row[facilityTypeIdx] || '기타').trim();
        const name = (row[facilityNameIdx] || '미상').trim();
        const roadAddr = (row[roadAddrIdx] || '').trim();
        const jibunAddr = (row[jibunAddrIdx] || '').trim();
        const address = roadAddr || jibunAddr || '주소 정보 없음';
        const police = (row[policeIdx] || '정보 없음').trim();
        
        let cctvRaw = (row[cctvYnIdx] || 'N').toUpperCase().trim();
        let cctvInstalled = (cctvRaw === 'Y' || cctvRaw === '1' || cctvRaw === '설치');
        const cctvCountStr = row[cctvCountIdx] || '0';
        const cctvCount = parseInt(cctvCountStr, 10) || (cctvInstalled ? 1 : 0);

        const roadWidth = (row[roadWidthIdx] || '').trim() || '정보 없음';

        items.push({
            id: i,
            type: type,
            name: name,
            roadAddr: roadAddr,
            jibunAddr: jibunAddr,
            address: address,
            lat: lat,
            lng: lng,
            police: police,
            cctv: cctvInstalled ? 'Y' : 'N',
            cctvCount: cctvCount,
            width: roadWidth
        });
    }

    console.log(`Successfully parsed ${items.length} records. (Invalid coordinates skipped: ${invalidCoordCount})`);

    const dataDir = path.join(__dirname, 'data');
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }

    const outputPath = path.join(dataDir, 'safety_zones.json');
    fs.writeFileSync(outputPath, JSON.stringify(items), 'utf-8');
    console.log(`Saved JSON data to ${outputPath} (${(fs.statSync(outputPath).size / 1024 / 1024).toFixed(2)} MB)`);
}

convert();
