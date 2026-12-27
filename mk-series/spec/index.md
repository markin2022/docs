---
title: MK 시리즈 제품 사양
description: MK 시리즈 IP 카메라 모듈(MK-E2525 / MK-E2625 / MK-E2532 / MK-E3590 / MK-E5535 / MK-E5555 / MK-E5655 / MK-E8515)의 하드웨어·소프트웨어 사양
---

# MK 시리즈 제품 사양

> 이 문서는 **MK 시리즈 IP 카메라 모듈**의 하드웨어와 소프트웨어 사양을 정리합니다. 모든 모델이 같은 SoC(Eyenix EN675)와 같은 펌웨어를 쓰므로 대부분의 사양이 같고, 이미지 센서에 따라 달라지는 항목만 모델별로 나눠 적었습니다.
>
> MK-E2625, MK-E2532, MK-E5555, MK-E5655, MK-E8515는 출시 예정 모델이며, 사양은 출시 전에 바뀔 수 있습니다.

{::options toc_levels="2..3" /}

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. 모델별 사양

<table>
  <thead>
    <tr>
      <th>항목</th>
      <th style="text-align: center">MK-E2525</th>
      <th class="hl" style="text-align: center">MK-E2625</th>
      <th style="text-align: center">MK-E2532</th>
      <th style="text-align: center">MK-E3590</th>
      <th style="text-align: center">MK-E5535</th>
      <th style="text-align: center">MK-E5555</th>
      <th class="hl" style="text-align: center">MK-E5655</th>
      <th style="text-align: center">MK-E8515</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>상태</td>
      <td style="text-align: center">양산</td>
      <td class="hl" style="text-align: center"><strong>출시 예정</strong></td>
      <td style="text-align: center"><strong>출시 예정</strong></td>
      <td style="text-align: center">양산</td>
      <td style="text-align: center">양산</td>
      <td colspan="2" style="text-align: center"><strong>출시 예정</strong></td>
      <td style="text-align: center"><strong>출시 예정</strong></td>
    </tr>
    <tr>
      <td>제품 모델명</td>
      <td style="text-align: center">MK-E-CAM_V100 MK-E2525</td>
      <td class="hl" style="text-align: center">MK-E-CAM_V100 MK-E2625</td>
      <td style="text-align: center">MK-E-CAM_V100 MK-E2532</td>
      <td style="text-align: center">MK-E-CAM_V100 MK-E3590</td>
      <td style="text-align: center">MK-E-CAM_V100 MK-E5535</td>
      <td style="text-align: center">MK-E-CAM_V100 MK-E5555</td>
      <td class="hl" style="text-align: center">MK-E-CAM_V100 MK-E5655</td>
      <td style="text-align: center">MK-E-CAM_V100 MK-E8515</td>
    </tr>
    <tr>
      <td>SoC</td>
      <td style="text-align: center">EN675E1</td>
      <td class="hl" style="text-align: center">EN675E2</td>
      <td style="text-align: center">EN675E1</td>
      <td style="text-align: center">EN675E1</td>
      <td style="text-align: center">EN675E1</td>
      <td style="text-align: center">EN675E1</td>
      <td class="hl" style="text-align: center">EN675E2</td>
      <td style="text-align: center">EN675E1</td>
    </tr>
    <tr>
      <td>이미지 센서</td>
      <td colspan="2" style="text-align: center">SmartSens SC235HAI</td>
      <td style="text-align: center">Sony IMX832</td>
      <td style="text-align: center">Sony IMX900 (글로벌 셔터)</td>
      <td style="text-align: center">Sony IMX335</td>
      <td colspan="2" style="text-align: center">SmartSens SC535</td>
      <td style="text-align: center">Sony IMX415</td>
    </tr>
    <tr>
      <td>센서 크기</td>
      <td colspan="2" style="text-align: center">1/2.9"</td>
      <td style="text-align: center">1/2.8"</td>
      <td style="text-align: center">1/3.1"</td>
      <td style="text-align: center">1/2.8"</td>
      <td colspan="2" style="text-align: center">1/2.7"</td>
      <td style="text-align: center">1/2.8"</td>
    </tr>
    <tr>
      <td>화소</td>
      <td colspan="2" style="text-align: center">2MP</td>
      <td style="text-align: center">2MP</td>
      <td style="text-align: center">3MP</td>
      <td style="text-align: center">5MP</td>
      <td colspan="2" style="text-align: center">5MP</td>
      <td style="text-align: center">8MP (4K)</td>
    </tr>
    <tr>
      <td>유효 화소</td>
      <td colspan="2" style="text-align: center">1920×1080</td>
      <td style="text-align: center">1920×1080</td>
      <td style="text-align: center">2064×1552</td>
      <td style="text-align: center">2592×1944</td>
      <td colspan="2" style="text-align: center">2592×1944</td>
      <td style="text-align: center">3840×2160</td>
    </tr>
    <tr>
      <td>최저 조도 (컬러, F1.2)</td>
      <td colspan="2" style="text-align: center">0.001 Lux</td>
      <td style="text-align: center">0.001 Lux</td>
      <td style="text-align: center">0.001 Lux</td>
      <td style="text-align: center">0.1 Lux</td>
      <td colspan="2" style="text-align: center">0.1 Lux</td>
      <td style="text-align: center">0.01 Lux</td>
    </tr>
    <tr>
      <td>최대 해상도<br>스트림 1</td>
      <td rowspan="3" style="text-align: center">1920×1080</td>
      <td style="text-align: center">1920×1080</td>
      <td rowspan="3" style="text-align: center">1920×1080</td>
      <td rowspan="3" style="text-align: center">2048×1536</td>
      <td rowspan="3" style="text-align: center">2592×1944</td>
      <td rowspan="3" style="text-align: center">2592×1944</td>
      <td style="text-align: center">2592×1944</td>
      <td style="text-align: center">3840×2160</td>
    </tr>
    <tr>
      <td>최대 해상도<br>스트림 2</td>
      <td class="hl" rowspan="2" style="text-align: center">704×576</td>
      <td class="hl" rowspan="2" style="text-align: center">704×576</td>
      <td rowspan="2" style="text-align: center">1920×1080</td>
    </tr>
    <tr>
      <td>최대 해상도<br>스트림 3</td>
    </tr>
    <tr>
      <td>최대 프레임레이트</td>
      <td colspan="2" style="text-align: center">60fps</td>
      <td style="text-align: center">60fps</td>
      <td style="text-align: center">60fps</td>
      <td style="text-align: center">30fps</td>
      <td colspan="2" style="text-align: center">30fps</td>
      <td style="text-align: center">30fps</td>
    </tr>
    <tr>
      <td>WDR</td>
      <td colspan="2" style="text-align: center">지원 (FRAME WDR)<br>켜면 최대 30fps</td>
      <td style="text-align: center">지원 (FRAME WDR / LINE HDR)<br>켜면 최대 30fps</td>
      <td style="text-align: center">지원 (FRAME WDR)<br>켜면 최대 30fps</td>
      <td style="text-align: center">지원 (FRAME WDR)</td>
      <td style="text-align: center">지원 (FRAME WDR)</td>
      <td class="hl" style="text-align: center">지원 안 함</td>
      <td style="text-align: center">미정</td>
    </tr>
    <tr>
      <td>AI 분석</td>
      <td style="text-align: center"><span class="ox-o" title="지원">O</span></td>
      <td class="hl" style="text-align: center"><span class="ox-x" title="없음">X</span></td>
      <td style="text-align: center"><span class="ox-o" title="지원">O</span></td>
      <td style="text-align: center"><span class="ox-o" title="지원">O</span></td>
      <td style="text-align: center"><span class="ox-o" title="지원">O</span></td>
      <td style="text-align: center"><span class="ox-o" title="지원">O</span></td>
      <td class="hl" style="text-align: center"><span class="ox-x" title="없음">X</span></td>
      <td style="text-align: center"><span class="ox-o" title="지원">O</span></td>
    </tr>
    <tr>
      <td>렌즈 모듈<sup class="opt">옵션</sup></td>
      <td colspan="2" style="text-align: center">2.8~12mm 또는 5~50mm</td>
      <td style="text-align: center">2.8~12mm 또는 5~50mm</td>
      <td style="text-align: center">2.7~13.5mm 또는 5~50mm</td>
      <td style="text-align: center">2.7~13.5mm 또는 5~50mm</td>
      <td colspan="2" style="text-align: center">2.7~13.5mm 또는 5~50mm</td>
      <td style="text-align: center">2.7~13.5mm</td>
    </tr>
  </tbody>
</table>

- 최대 해상도는 스트림 하나만 쓸 때의 값입니다. 세 스트림의 화소율 합(가로×세로×fps)은 인코더 용량(약 220M 화소/s) 안이어야 하므로, 스트림 1을 최대 해상도로 쓰면 스트림 2·3에서 고를 수 있는 해상도가 줄어듭니다. MK-E8515는 용량이 약 260M 화소/s이고 MJPEG 스트림은 여기에 더하지 않습니다.
- 항목 이름의 <sup class="opt">옵션</sup> 표시는 제품 구성에 따라 장착하는 하드웨어입니다. 오디오, 알람 입출력, microSD, 줌·포커스 렌즈가 없는 제품에서는 해당 기능과 설정 메뉴가 나오지 않습니다.

## 2. 하드웨어 공통 사양

| 항목 | 내용 |
| --- | --- |
| SoC | Eyenix EN675E1 [KOREA] (RISC-V 64bit, NPU 내장, DDR 512MB). MK-E2625·MK-E5655는 EN675E2 (DDR 256MB) |
| 셔터 속도 | 자동 / 수동 (1/30 ~ 1/30,000초) |
| 저속 셔터 | 끔 / x2 / x4 / x8 |
| AWB | 자동 / 수동 / ATW |
| BLC / HLC | 켬 / 끔 |
| 3DNR | 자동 |
| 주야간 | IR 컷 필터, IR LED 제어, 조도 센서(ADC) 입력 |
| 렌즈 구동<sup class="opt">옵션</sup> | 2-모터 AF (줌 / 포커스), DC 아이리스 |
| 영상 압축 | H.265 / H.264 / MJPEG |
| 오디오<sup class="opt">옵션</sup> | 입력 1 / 출력 1 |
| 알람<sup class="opt">옵션</sup> | 디지털 입력 1 / 릴레이 출력 1 |
| 저장 장치<sup class="opt">옵션</sup> | microSD |
| 리셋 버튼 | 5초 이상 누르면 공장 초기화 후 재부팅 |
| LED | 상태 LED (녹색·적색·주황: 시작 중, 영상 접속, 모션 감지, 공장 초기화 표시), 네트워크 링크 LED. LED별 동작 설정 (3.5 참고) |
| LAN | 10/100BASE-T (Auto MDI/MDIX) |
| 동작 온도 / 습도 | -10 ~ +50°C / 90% RH 이하 |

## 3. 소프트웨어 사양

모든 모델에 같은 펌웨어가 들어가며, 부팅할 때 센서를 읽어 모델을 자동으로 판별합니다. 아래 사양은 펌웨어 v0.9.8-5eae135 기준입니다.

- 제품명은 모든 모델이 같은 **MK-E-CAM_V100**이고, 모델은 하드웨어 모델명(MK-E&lt;모델 번호&gt;)으로 구분합니다. ONVIF 장비 정보의 모델명도 하드웨어 모델명입니다. 제품 모델명은 '제품명 하드웨어 모델명'(예: MK-E-CAM_V100 MK-E5535)입니다.

### 3.1 영상

| 항목 | 내용 |
| --- | --- |
| 스트림 | 최대 3개 동시 송출 (Profile_1 ~ Profile_3). MK-E2625·MK-E5655는 스트림 2·3 해상도 704×576 이하, MK-E8515는 1920×1080 이하 |
| 프로파일 | 기본 3개 + 추가 (모두 8개까지, 웹·ONVIF에서 추가). 추가한 프로파일의 RTSP 주소는 프로파일 이름 |
| 코덱 | 모든 스트림 H.265 / H.264 / MJPEG (MJPEG는 한 번에 한 스트림). 기본 스트림 1·2 H.264, 스트림 3 MJPEG |
| 코덱 프로파일 | H.264: Baseline, Main, High / H.265: Main |
| 최대 해상도 | 2MP 1920×1080, 3MP 2048×1536, 5MP 2592×1944, 4K 3840×2160 ([1. 모델별 사양](#1-모델별-사양) 참고) |
| 프레임레이트 | 최대 60fps (2MP·3MP) / 30fps (5MP·4K). 세 스트림 합이 인코더 용량(약 220M 화소/s, MK-E8515는 약 260M) 안 |
| 시스템 주파수 | 60Hz (30 / 60fps, 기본) / 50Hz (25 / 50fps) |
| 비트레이트 | CBR / VBR. 모든 스트림 64~16,384kbps |
| GOP / 화질 | GOP 1~120, 화질 0~10, 스마트 배경 (H.264·H.265, 기본 켬) |
| 회전 / 반전 | 0° / 90°(세로 영상, H.264·H.265) / 180°, 좌우 반전 |
| OSD | 최대 8개. 텍스트(한글·중국어 간체·번체 가능, 64자), 날짜, 시간, 날짜·시간, 렌즈 동작<br>날짜 형식 4가지, 시간 24시간 / 12시간, 위치 4모서리 / 사용자 지정, 글자 크기 32~100, 글자·배경색 7가지 |
| 프라이버시 마스크 | 최대 4개, 사각형, 색 3가지 (검정 / 회색 / 흰색) |
| 스냅샷 | JPEG (웹, HTTP API, ONVIF) |

### 3.2 오디오<sup class="opt">옵션</sup>

| 항목 | 내용 |
| --- | --- |
| 코덱 | G.711 μ-law / A-law, 8kHz |
| 양방향 오디오 | 마이크 → RTSP 스트림·녹화, 스피커 ← ONVIF / RTSP 백채널, 웹 '말하기' |
| 레벨 | 마이크 감도·스피커 볼륨 0~100, 마이크 레벨 측정, 테스트음 |
| 비명 감지 | 마이크 소리의 높이·크기·길이로 비명 판정, 민감도 0~100. ONVIF 오디오 분류 이벤트(`tns1:RuleEngine/AudioDetector/Class`, Class `scream`) |
| 오디오 파일 | WAV(8kHz 모노, 16비트 PCM / G.711) 업로드, 파일당 60초, 16개·합계 300초. 웹·HTTP API 요청 또는 이벤트 동작으로 스피커 재생, 반복 1~10회 |
| 스케줄 오디오 출력 | 요일 반복 또는 날짜 지정(한 번), 시:분에 오디오 파일을 스피커로 재생, 최대 16개 |

### 3.3 영상 조정

| 항목 | 내용 |
| --- | --- |
| 노출 | 자동 / 수동 / 플리커 방지, 셔터 범위, 최대 게인, 디블러, 스팟 포화 억제 |
| 저속 셔터 (DSS) | 끔 / x2 / x4 / x8 |
| DC 아이리스 | ELC (아이리스 열고 셔터·게인으로 조절) / ALC (아이리스로 조절) |
| WDR | FRAME WDR (MK-E2532는 LINE HDR 2·3프레임도 선택), 강도 0~100, 영역별 목표 밝기. 켜면 두 프레임을 합성하므로 스트림은 최대 30fps ([1. 모델별 사양](#1-모델별-사양) 참고). MK-E5655는 WDR이 없음 |
| 역광 | BLC, HLC (강한 빛 마스크, 임계값 0~20) |
| 색상 | 화이트밸런스 자동 / 자동 (확장 범위) (R·G·B 게인) / 수동 (3000K·5000K·8000K, R·B 게인), 색별(빨강·노랑·초록·파랑) 색상·채도, 색 억제 (밝은 영역·임계값, 경계 색 억제 일반·WDR, 저조도) |
| 화질 | 밝기·대비·선명도 0~255, 선명도 세부 (엣지 강조·큰 엣지·작은 엣지·문턱값), 감마 0.45~0.75 / 적응형 (주간·야간), ACE (끔 / 낮음 / 중간 / 높음, 강도), 디포그 (끔 / 수동 / 자동), ACE·디포그 밝기, 3D·2D DNR, 2D DNR 엣지 레벨 |
| 저조도 보정 | 게인 구간(시작·중간·최대)에 따라 선명도·2D/3D DNR·ACE·디포그와 채도·밝기 목표를 단계적으로 조정. 구간, 구간별 샤프니스, 저조도 3D·2D DNR, 중간·최대 채도와 밝기 목표, 저조도 밝기, 프리셋 (기본값 / 1~3단계). [화질 튜닝 가이드](../tuning/) |
| 주야간 | 주간 / 야간 / 자동 (게인) / 자동 (ADC, 조도 센서) / 스케줄 (요일별 주간·야간 시작 시각), 전환 임계값·마진, 전환 대기 0~30초, IR LED (자동 / 켬 / 끔, 밝기) |

### 3.4 렌즈 · PTZ<sup class="opt">옵션</sup>

| 항목 | 내용 |
| --- | --- |
| 줌 / 포커스 | 전동 줌·포커스, 포커스 모드 자동 / 줌 트레이스 / 수동, 원터치 AF, 초기화, 렌즈 고정, 포커스 한계 (렌즈 돌출 방지) |
| 프리셋 | 최대 64개, 홈 위치 |

### 3.5 이벤트

| 항목 | 내용 |
| --- | --- |
| 모션 감지 | 22×18 셀 격자, 민감도 0~100, 최소 셀 수, 발생·해제 지연 |
| 영상 이벤트 | 영상 가림·급변, 영상 신호 없음, 주야간 전환 |
| 입출력<sup class="opt">옵션</sup> | 디지털 입력 1 (NO / NC), 릴레이 출력 1 (유지 / 펄스 1~60초, NO / NC) |
| 이벤트 동작<sup class="opt">옵션</sup> | 릴레이 출력 최대 4개: 모션·입력·AI·비명 이벤트 → 릴레이, 유지 시간 0~3,600초<br>오디오 재생 최대 4개: 이벤트 → 스피커로 오디오 파일 재생, 반복 1~10회, 대기 시간 0~3,600초<br>LED 출력 최대 4개: 이벤트 → LED 켬 / 끔 / 깜박임, 유지 시간 0~3,600초 |
| 상태 LED | LED1·LED2·링크 LED마다 기본 동작 / 상시 켜짐 / 꺼짐 / 깜박임 / 조건별 동작 (링크, 접속, 녹화, 모션, AI, 비명, 입력, 릴레이, 저장장치 오류 중 최대 4개) |
| 오디오 이벤트<sup class="opt">옵션</sup> | 비명 감지 (3.2 참고) |
| 기타 | SD 카드 이상, 녹화 상태, DDNS 갱신 결과 |

### 3.6 AI 분석

| 항목 | 내용 |
| --- | --- |
| 대상 모델 | MK-E2625·MK-E5655를 뺀 모든 모델 (두 모델은 메모리가 작아 AI 분석 기능과 메뉴가 없음) |
| 객체 감지 | NPU. 사람, 승용차, 오토바이, 자전거, 트럭, 버스. 종류별 최소 신뢰도 10~90%, 분석 5~15fps, 객체 크기 필터(픽셀) |
| 객체 추적 | 객체마다 번호 유지 (2초 가림 허용), 1프레임 오검출 제거 |
| 규칙 | 영역 4개: 침입 / 나타남 / 사라짐 / 배회(5~600초)<br>선 4개: 라인 통과 (방향 구분)<br>제외 영역 4개. 규칙마다 대상 객체 선택<br>이벤트별 모션 감지 연동 (모션 이벤트도 발생) |
| 객체 스냅샷 | 베스트샷 / 규칙 이벤트마다 JPEG, 최근 50장. ONVIF 이벤트·메타데이터와 MQTT에 이미지 주소 포함 |
| 영상에 객체 박스 표시 | 감지한 객체 상자를 영상 자체에 그림 (모든 스트림·녹화·스냅샷). 테두리 / 채움(객체 가림), 객체 종류별 색 또는 8색, 불투명도 100·50·25%, 최대 28개 |
| 메타데이터 | ONVIF 메타데이터 스트림 (객체 상자·종류·번호), MQTT 객체 발행 |

### 3.7 녹화<sup class="opt">옵션</sup>

| 항목 | 내용 |
| --- | --- |
| 기본값 | 출하 때 켜짐 (v0.9.1부터). OEM 프로파일(`hardware.recording`)로 끔 |
| 저장 장치 | microSD (FAT32, 웹에서 포맷), MP4 파일. 정전 때 기록된 부분까지 보존 |
| 녹화 방식 | 상시 / 스케줄 (요일×시간) / 이벤트 (모션·입력·AI·비명), 이벤트 후 0~600초, 파일 길이 30~3,600초, 덮어쓰기 |
| 재생 | 웹 날짜·타임라인 재생 0.5~8배속, 녹화 다운로드(MP4)·삭제, HTTP API 재생 |

### 3.8 네트워크

| 항목 | 내용 |
| --- | --- |
| IP | IPv4 (DHCP / 고정), IPv6 (RA, DHCPv6 Stateful / Stateless, 고정), DNS, 호스트명, MTU 576~1500 |
| 프로토콜 | HTTP / HTTPS, RTSP / RTSPS, RTP (UDP / TCP), RTSP over HTTP / WebSocket, 멀티캐스트, NTP, DHCP |
| RTSP 동시 세션 | 최대 16 (MK-E2625·MK-E5655는 12). 웹 실시간 보기 포함 |
| 장치 검색 | WS-Discovery, UPnP, Zeroconf (mDNS·링크로컬), [M 프로토콜](../../protocol/m/) ([mInstaller](../../mInstaller/), AES-256-GCM 암호화) |
| DDNS | DynDNS v2 (Dyn, No-IP 등), Duck DNS, Custom URL |
| IEEE 802.1X | PEAP / TTLS (MSCHAPv2, GTC, PAP), EAP-TLS, EAP-MD5 |
| IP 필터 | IPv4 허용 목록 / 차단 목록 |
| MQTT | 브로커 2개, mqtt / mqtts (TLS), QoS 0 / 1 / 2, 이벤트·AI 결과 JSON |
| 기본 포트 | HTTP 80, HTTPS 443, RTSP 554, RTSPS 322, SSH 2222 (변경 가능. RTSPS와 SSH는 출하 기본 꺼짐) |

### 3.9 연동

| 항목 | 내용 |
| --- | --- |
| ONVIF | Profile S / T / M. Device, Media, Media2, Imaging, PTZ, Event, DeviceIO, Analytics 서비스. [ONVIF 연동 매뉴얼](../onvif/) |
| ONVIF 이벤트 | Pull Point, Basic Notification, MQTT 이벤트 브로커 |
| HTTP API | JSON API (실시간·녹화 영상, 스냅샷, 설정). [HTTP API](../api/) |
| RTSP 주소 | rtsp://&lt;IP>/Profile_1 ~ Profile_3 (경로 변경 가능) |

### 3.10 보안

| 항목 | 내용 |
| --- | --- |
| 사용자 | 최대 16명, 3등급 (Administrator / Operator / User). 웹·ONVIF·RTSP 계정 공용 |
| 비밀번호 | 9~16자, 대문자·소문자·숫자·특수문자 포함, 반복·연속 문자 금지, 직전 비밀번호 재사용 금지. 최초 접속 시 설정 강제는 OEM 선택(출하 기본 꺼짐, 공장 비밀번호 `1234`) |
| 로그인 보안 | 로그인 실패 제한 (5~20회, 5~1,440분), 자동 로그아웃 (5~1,440분). 출하 기본 모두 꺼짐 |
| 암호화 통신 | HTTPS·RTSPS (TLS), MQTTS, IEEE 802.1X |
| HTTPS 인증서 | 자체 서명 (자동 생성) 또는 업로드 (.p12 / .pfx, PEM). RSA 2048~4096, EC P-256·P-384. 재부팅 없이 적용 |
| 인증 | ONVIF WS-Security / HTTP Digest, RTSP Digest (Basic 선택), 요청별 사용자 등급 검사 |
| 감사기록 | 로그인·설정 변경·유지보수, RTSP 스트림 시작·종료, 네트워크 케이블 연결 끊김·복구 기록, 반복 기록 10분 단위 집계, 검색, CSV 다운로드 |
| 비밀번호 복구 | 리셋 버튼(전체 초기화)으로 최고관리자 비밀번호 재설정 |
| 펌웨어 보호 | 전자 서명된 펌웨어만 설치, SHA-512 확인, 설치한 펌웨어 파일의 SHA-512 표시 |

### 3.11 유지보수

| 항목 | 내용 |
| --- | --- |
| 펌웨어 업그레이드 | 웹 (HTTPS), ONVIF. 설정 유지. 웹에서 OEM 프로파일을 함께 적용 가능 |
| 백업 / 복원 | 전체 설정 백업 (비밀값은 백업 비밀번호로 암호화), 같은 모델에 복원 |
| 초기화 / 재부팅 | 항목별 공장 초기화 (네트워크, 사용자, 시간, 영상, 이미지, PTZ, 녹화, 이벤트), 리셋 버튼 전체 초기화 (5초), 재부팅 |
| 상태 / 알림 | CPU·메모리 상태(여유 / 보통 / 높음 / 위험), 네트워크 송수신량, 스트림 상태, 접속자 목록, 워치독 (진단 보고서 다운로드), 관리자 알림 |
| 원격 셸 | SSH. 출하 기본 꺼짐, 웹에서 켜고 끔, 최고관리자 계정으로 로그인 |

### 3.12 웹 UI

| 항목 | 내용 |
| --- | --- |
| 브라우저 | Chrome / Edge (권장), Safari 16.4 이상, Firefox 130 이상. 플러그인 설치 없음 |
| 언어 | 한국어, English, 日本語, Français, Español, Deutsch, 简体中文, 繁體中文 |
| 화면 | 실시간 보기 (디지털 확대 8배, 모션·AI 표시), 녹화 재생, 설정, 밝은 / 어두운 테마 |

자세한 기능과 설정 방법은 [사용자 설명서](../)를 보십시오.

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.12 | 최초 작성 (펌웨어 v0.5.0 기준) |
| v1.01 | 2026.12.12 | 모델별 사양 정리(기존 모델명·스트림 1 해상도·전원·PCB 크기 삭제), 렌즈 모듈 확정, 영상 해상도를 최대 해상도로 표기, 최대 프레임레이트 (2MP·3MP 60fps, 5MP·4K 30fps), MK-2525 양산, WDR (MK-2525·MK-3590 지원, FRAME WDR), 모듈 사진 삭제, 센서 크기 (센서 제조사 자료 기준), 최저 조도 측정 조건 (컬러, F1.2) |
| v1.02 | 2026.12.15 | 펌웨어 v0.7.0 반영: 프라이버시 마스크 최대 4개, 영상에 객체 박스 표시, 컬러 저조도 보정 설정, 리셋 버튼(공장 초기화), 관리자 비밀번호 복구 |
| v1.03 | 2026.12.17 | 펌웨어 v0.8.0 반영: 비명 감지, 오디오 파일 재생과 이벤트 동작(오디오 재생), AI 규칙 모션 감지 연동, OSD 중국어, 출하 기본값(초기 비밀번호 변경 강제·로그인 보안·녹화 꺼짐) |
| v1.04 | 2026.12.17 | 펌웨어 v0.9.0 반영: 하드웨어 모델명(MK-E&lt;모델 번호&gt;)과 제품명 MK-CAM_V100, 상태 LED·링크 LED, 프로파일 추가와 프로파일 이름 RTSP 주소 |
| v1.05 | 2026.12.17 | 펌웨어 v0.9.1 반영: MK-2532·MK-5555 WDR 지원(MK-2532 라인 HDR 선택), 시스템 주파수 50/60Hz, 녹화 기본 켬, 감사기록에 RTSP 스트림 시작·종료 |
| v1.06 | 2026.12.18 | 펌웨어 v0.9.2 반영: 컬러 저조도 보정을 게인 구간 방식의 저조도 보정으로, 감마 적응형·ACE 강도·색 억제 세부. 개정 이력을 문서 끝으로 옮김 |
| v1.07 | 2026.12.18 | 모델 표기를 하드웨어 모델명(MK-E…)으로 통일, 모델별 사양 표에 제품 모델명 행 |
| v1.08 | 2026.12.19 | 출시 예정 모델 MK-E2625·MK-E5655(EN675E2) 추가, 모델별 사양 표에 SoC·AI 분석 행 |
| v1.09 | 2026.12.19 | 모델별 사양 표에서 MK-E2525·MK-E2625, MK-E5555·MK-E5655의 같은 사양을 한 칸으로 합침, 출시 예정 연도 표기 삭제, AI 분석 행을 O·X 아이콘으로, MK-E2625·MK-E5655의 개별 사양 칸 노란 배경, 최대 해상도를 스트림 1·2·3으로 나눔, 머리말의 MK-E2625·MK-E5655 안내 삭제, 코덱·프레임레이트·비트레이트를 펌웨어에 맞춤(모든 스트림 H.264·H.265·MJPEG, 64~16,384kbps) |
| v1.10 | 2026.12.19 | MK-E5655는 WDR 지원 안 함(모델별 사양 표, 3.3 영상 조정) |
| v1.11 | 2026.12.22 | 펌웨어 v0.9.7 이후(c4040f1) 반영: 제품명 MK-E-CAM_V100, 스마트 배경, 자동 화이트밸런스 R·G·B 게인(채도 항목 삭제), RTSP 동시 세션 16·12, 감사기록의 케이블 연결 기록, 펌웨어 해시, 상태 화면 표시 |
| v1.12 | 2026.12.22 | 펌웨어 v0.9.8 반영: 스케줄 오디오 출력, 주야간 자동 (게인)·자동 (ADC). MQTT QoS 2 |
| v1.13 | 2026.12.23 | 펌웨어 v0.9.8-aa9c657 반영: 상태 LED 설정과 LED 출력(3.5), 주야간 스케줄(3.3), 포커스 한계(3.4), MK-E8515 스트림 2·3 해상도와 인코더 용량, ONVIF 장비 정보의 모델명 |
| v1.14 | 2026.12.24 | 펌웨어 v0.9.8-0ad9e11 반영: HTTPS 인증서 업로드(3.10), 펌웨어와 OEM 프로파일 함께 업그레이드(3.11) |
| v1.15 | 2026.12.27 | 펌웨어 v0.9.8-5eae135 반영: SSH 원격 셸(3.8, 3.11), 워치독 진단 보고서(3.11) |
