# 구현 계획서 (Implementation Plan) - 전국 어린이 보호구역 지도 서비스

## 1. 개요 (Overview)
`전국어린이보호구역표준데이터.csv` 파일(약 14,648건)을 활용하여 CCTV 설치 여부에 따른 마커 색상 구분(설치: 파란색, 미설치: 빨간색), 시설종류 및 CCTV 필터링, 검색 및 마커 클릭 시 상세 팝업을 제공하는 대용량 시각화 지도 웹 애플리케이션 개발 구현 계획입니다.

---

## 2. 작업 단계 및 구성 요소 (Implementation Steps)

### Step 1: 데이터 전처리 (Data Pipeline)
- **파일**: `convert_csv_to_json.py`
- **역할**: 
  - `전국어린이보호구역표준데이터.csv` (CP949/EUC-KR 인코딩) 파싱.
  - 좌표(위도/경도) 유효성 검사 (한국 좌표 범위: 위도 33~39, 경도 124~132).
  - 필요한 속성 추출: `시설종류`, `대상시설명`, `소재지도로명주소`, `소재지지번주소`, `위도`, `경도`, `관할경찰서명`, `CCTV설치여부`, `CCTV설치대수`, `보호구역도로폭`.
  - 정제 결과를 `data/safety_zones.json` (UTF-8)으로 저장.

### Step 2: 웹 프론트엔드 구조 구축 (Web Layout)
- **파일**: `index.html`
- **역할**:
  - OpenStreetMap & Leaflet.js, Leaflet.markercluster, FontAwesome 라이브러리 CDN 로드.
  - 접이식 사이드바 (필터 컨트롤, 검색바, 시설종류 다중 체크박스, CCTV 설치여부 필터, 요약 통계 카드) 구축.
  - 반응형 메인 지도 화면 배치.

### Step 3: 스타일 및 UI 디자인 (Styling)
- **파일**: `styles.css`
- **역할**:
  - Glassmorphic 프리미엄 모던 대시보드 테마 적용.
  - 파란색(CCTV 설치, `#2563EB`) & 빨간색(CCTV 미설치, `#DC2626`) 커스텀 마커 아이콘 및 마커 클러스터 스타일.
  - 팝업 카드 및 반응형 모바일/데스크톱 레이아웃 정의.

### Step 4: 메인 애플리케이션 로직 (JavaScript Logic)
- **파일**: `app.js`
- **역할**:
  - `data/safety_zones.json` 로드 및 Leaflet 지도 초기화.
  - Leaflet MarkerClusterGroup을 적용하여 14,000건 대용량 마커를 60fps로 매끄럽게 클러스터링 및 표출.
  - 파란색/빨간색 SVG 커스텀 마커 표출.
  - 마커 클릭 팝업: 대상시설명, 주소 (도로명주소 우선, fallback 지번주소), 보호구역도로폭, 관할경찰서명, CCTV 설치 뱃지 표출.
  - 동적 필터링(시설종류 개별/전체, CCTV 여부 전체/설치/미설치, 키워드 검색) 및 실시간 요약 통계(총 시설 수, CCTV 설치율, 미설치 수) 반영.

### Step 5: 검증 및 테스트 (Verification)
- 로컬 웹 서버(`npx http-server` 또는 `python -m http.server`) 실행 후 기능 테스트.
