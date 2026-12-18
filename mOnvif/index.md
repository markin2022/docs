---
title: mOnvif 사용자 매뉴얼
description: MK 시리즈 ONVIF 테스트 프로그램(mOnvif) 사용자 매뉴얼
---

# mOnvif 사용자 매뉴얼

> **mOnvif** 는 MK 시리즈 카메라의 ONVIF 기능을 확인하는 Windows용 테스트 프로그램입니다. 왼쪽에 검색된 카메라 목록과 그 아래 선택한 카메라의 RTSP 영상을, 오른쪽에 기능별 설정·테스트 버튼을 표시합니다. 영상은 필요할 때 큰 창으로 볼 수 있고, 화면은 한국어 · 영어 · 일본어로 바꿀 수 있습니다. 모든 ONVIF 요청과 응답은 로그 창에서 확인할 수 있습니다.

## 목차
{: .no_toc}

* 목차
{:toc}

---

## 1. 시작하기

### 1.1 설치 및 실행

1. 배포된 `mOnvif-vX.X.exe` 설치 파일을 실행해 설치합니다. (관리자 권한 필요)
2. 설치 중 Windows 방화벽에 **mOnvif** 인바운드 허용 규칙이 추가됩니다. 장치 검색 응답(UDP 3702)과 RTSP UDP 영상을 받기 위한 것이며, 제거하면 규칙도 함께 삭제됩니다.
3. 바탕화면 또는 시작 메뉴에서 **mOnvif** 를 실행합니다.
4. 프로그램은 한 번에 하나만 실행됩니다.
5. 제거는 시작 메뉴의 **mOnvif → Uninstall** 또는 Windows **설정 → 앱** 에서 합니다.

| 아이콘 | 파일 | 설명 |
| :---: | --- | --- |
| ![](images/icons/setup.png) | `mOnvif-vX.X.exe` | 설치 프로그램 |
| ![](images/icons/app.png) | `mOnvif.exe` | 프로그램 (바탕화면 · 시작 메뉴 바로 가기) |
| ![](images/icons/uninstall.png) | `uninst.exe` | 제거 프로그램 (설치 폴더) |

### 1.2 준비 사항

| 항목 | 내용 |
| --- | --- |
| 운영체제 | Windows 10 / 11 |
| 네트워크 | 카메라와 같은 대역에 PC 연결 (WS-Discovery 멀티캐스트 239.255.255.250:3702) |
| 계정 | 카메라 ONVIF 계정 (MK 시리즈는 웹 계정과 같음) |
| 영상 | 별도 플레이어 필요 없음 (FFmpeg 내장, 가능하면 GPU 디코딩) |
| 화면 언어 | 한국어 / English / 日本語 (2.3). 글꼴은 프로그램에 들어 있어 PC 에 따로 설치할 필요 없음 (Noto Sans KR / JP) |

---

## 2. 화면 구성

![mOnvif 메인 화면](images/main.png)

| 영역 | 설명 |
| --- | --- |
| **상단 도구 영역** | 네트워크 카드 선택, 검색, IP/주소 직접 추가, 계정, 로그 창, 화면 언어, 프로그램 정보 |
| **왼쪽 위 장치 목록** | 검색된 카메라. 필터 입력란과 **MK 시리즈만** 체크박스 |
| **왼쪽 아래 영상** | 선택한 카메라의 RTSP 영상과 영상 위 컨트롤(4장). 큰 창으로 볼 수 있음(4.5) |
| **오른쪽 탭** | 장치 · 네트워크 · 미디어 · RTSP · 이미징 · PTZ · 이벤트 · 입출력/분석/OSD · Raw SOAP · 단위 테스트. 각 탭은 위에 버튼, 아래에 응답 |
| **하단 상태 표시줄** | 장치 수, 표시 중인 장치 수, 화면 저장 결과 |

목록과 영상 사이, 왼쪽과 오른쪽 영역 사이, 각 탭의 버튼과 응답 사이의 경계선은 마우스로 끌어 크기를 바꿀 수 있습니다. 나눈 크기는 다음 실행 때도 유지됩니다.

> ℹ️ 이 장의 화면은 v1.0 첫 배포 때의 배치(영상이 오른쪽 위, 응답이 오른쪽)입니다. 버튼과 기능은 같습니다.

### 2.1 상단 도구 버튼

| 아이콘 | 버튼 | 기능 |
| :---: | --- | --- |
| ![](images/icons/search.png) | **검색** | 선택한 네트워크 카드로 WS-Discovery 검색 (단축키 **F5**) |
| ![](images/icons/add.png) | **추가** | 입력란의 IP 또는 ONVIF 주소(`http://IP/onvif/device_service`)를 목록에 추가 |
| ![](images/icons/user.png) | **계정 적용** | 입력한 사용자/비밀번호로 모든 장치에 다시 로그인 |
| ![](images/icons/log.png) | **로그** | 요청/응답 로그 창 열기 (단축키 **Ctrl+L**, 7장) |
|  | **언어** | 한국어 / English / 日本語 선택 (2.3) |
| ![](images/icons/settings.png) | **프로그램 정보** | 버전 정보 |

### 2.2 단축키

| 키 | 기능 |
| --- | --- |
| F5 | 다시 검색 |
| Ctrl+L | 로그 창 열기 |
| F12 | 메인 창을 이미지로 저장 (`사진\mOnvif\screen_*.png`) |
| Shift+F12 | 로그 창을 이미지로 저장 |

### 2.3 화면 언어

상단 **언어** 콤보에서 **한국어** · **English** · **日本語** 중 하나를 고릅니다. 바꾸면 확인 창이 뜨고, **예** 를 누르면 프로그램이 다시 시작되며 고른 언어로 표시됩니다. 고른 언어는 저장되어 다음 실행 때도 사용됩니다.

* 처음 실행할 때는 Windows 언어를 따릅니다. (한국어 → 한국어, 일본어 → 日本語, 그 밖 → English)
* 메뉴 · 버튼 · 확인 창 · 상태 문구와 단위 테스트 보고서(CSV / HTML)가 고른 언어로 나옵니다. ONVIF 동작 이름(GetProfiles 등)과 카메라가 보낸 응답은 그대로 표시됩니다.

---

## 3. 장치 검색과 연결

### 3.1 검색

1. 상단 콤보에서 카메라가 연결된 **네트워크 카드** 를 고릅니다. (**모든 네트워크 카드** 는 모든 IPv4 카드로 동시에 검색)
2. **검색** 버튼(또는 F5)을 누르면 약 4초 동안 Probe 를 보내고 응답한 장치를 목록에 추가합니다.
3. 검색되지 않는 장치는 입력란에 IP 를 넣고 **＋** 를 누르면 직접 추가됩니다. 직접 추가한 장치는 다음 실행 때도 남습니다.

### 3.2 장치 목록

| 항목 | 설명 |
| --- | --- |
| 모델 / 이름 | GetDeviceInformation 의 모델 (연결 전에는 검색 Scope 의 이름) |
| IP | 장치 주소 |
| 펌웨어 | 펌웨어 버전 |
| 상태 | `연결됨` / `연결 중` / `인증 실패` 등. 마우스를 올리면 자세한 내용 표시 |

* **MK 시리즈만** 을 켜면 Scope · 제조사 · 모델에 MarkIn / MK- 가 있는 장치만 보입니다. 같은 대역에 다른 회사 ONVIF 장치가 많을 때 사용합니다.
* 자동 로그인은 MK 시리즈 장치와 직접 추가한 장치에만 합니다. 다른 장치는 선택할 때 연결합니다.
* 오른쪽 클릭 메뉴: **웹 페이지 열기**, **다시 연결**, **IP / 주소 복사**, **목록에서 삭제**.

### 3.3 계정

상단 **계정** 칸에 사용자와 비밀번호를 넣고 **계정 적용** 을 누릅니다. 입력한 계정은 저장되어 다음 실행 때 사용됩니다.

연결 순서는 다음과 같습니다.

1. `GetSystemDateAndTime` (인증 없이) — 카메라와 PC 의 시각 차이를 구해 WS-UsernameToken 의 시각을 맞춥니다.
2. `GetServices` (실패하면 `GetCapabilities`) — 서비스 주소 수집
3. `GetDeviceInformation` — 모델 · 펌웨어 표시
4. `GetProfiles` → `GetStreamUri` → 영상 재생

> 💡 상태가 `인증 실패` 이면 카메라 계정이 맞는지 확인하세요. 로그 창에서 `NotAuthorized` 응답을 확인할 수 있습니다.

---

## 4. 영상과 영상 위 컨트롤

영상 위 버튼은 아이콘으로 표시됩니다. 마우스를 올리면 버튼 설명이 나옵니다.

영상이 좁을 때(왼쪽 아래에 작게 표시될 때)는 상단 바에 스트림 정보, ▶ / ■, 크게 보기 버튼만 보입니다. 나머지 버튼과 PTZ / 포커스는 영상을 넓히거나 큰 창(4.5)으로 열면 나타납니다.

### 4.1 상단 바

| 아이콘 | 항목 | 설명 |
| :---: | --- | --- |
|  | 스트림 정보 | 코덱 · 해상도 · fps · kbps · GPU/CPU 디코딩 |
|  | 프로파일 | Profile_1/2/3 중 재생할 프로파일 선택 |
|  | TCP / UDP | RTSP 전송 방식 |
| <img src="images/icons/v_play.png" width="24"> <img src="images/icons/v_stop.png" width="24"> | **재생 / 정지** | 정지 상태에서 ▶, 재생 중에는 ■ |
| <img src="images/icons/v_capture.png" width="24"> | **캡처** | 현재 화면을 PNG 로 저장 (`사진\mOnvif`) |
| <img src="images/icons/v_snapshot.png" width="24"> | **스냅샷** | ONVIF `GetSnapshotUri` 로 카메라 JPEG 를 받아 창으로 표시 (HTTP Digest 인증) |
| <img src="images/icons/v_record.png" width="24"> | **녹화** | MP4 로 녹화 시작/중지 (`동영상\mOnvif`) |
| <img src="images/icons/v_osd.png" width="24"> | **OSD** | 카메라 OSD 위치(Media2 `GetOSDs`)를 영상 위에 노란 상자로 표시 |
| <img src="images/icons/v_ai.png" width="24"> | **AI** | AI 객체 정보(RTSP 메타데이터)를 영상 위에 상자로 표시 (4.4) |
| <img src="images/icons/v_expand.png" width="24"> <img src="images/icons/v_restore.png" width="24"> | **크게 보기 / 원래대로** | 영상을 큰 창으로 열기 / 원래 자리로 되돌리기 (4.5) |

### 4.2 PTZ / 포커스 (오른쪽 아래)

PTZ 또는 포커스를 지원하는 모델에서만 활성화됩니다.

| 아이콘 | 버튼 | 동작 |
| :---: | --- | --- |
| <img src="images/icons/v_zoom_out.png" width="24"> <img src="images/icons/v_zoom_in.png" width="24"> | **줌 축소 / 확대** | 누르고 있는 동안 `ContinuousMove`, 떼면 `Stop` |
| <img src="images/icons/v_home.png" width="24"> | **홈** | `GotoHomePosition` |
| <img src="images/icons/v_focus_near.png" width="24"> <img src="images/icons/v_focus_far.png" width="24"> | **포커스 근거리 / 원거리** | 누르고 있는 동안 Imaging `Move(Continuous)`, 떼면 `Stop` |
| <img src="images/icons/v_af.png" width="24"> | **AF** | 자동 포커스 켜기/끄기 (`SetImagingSettings` Focus/AutoFocusMode) |
|  | 프리셋 | `GetPresets` 목록 |
| <img src="images/icons/v_preset_go.png" width="24"> | **프리셋 이동** | 선택한 프리셋으로 이동 (`GotoPreset`) |
| <img src="images/icons/v_preset_save.png" width="24"> | **프리셋 저장** | 현재 위치를 새 프리셋으로 저장 (`SetPreset`) |

### 4.3 이벤트 알림 (왼쪽 아래)

이벤트 탭에서 수신을 시작하고 **영상 위에 이벤트 표시** 를 켜면, 받은 이벤트가 영상 왼쪽 아래에 8초 동안 표시됩니다. 감지 상태가 `true` 인 이벤트(모션, 영역 진입 등)는 빨간색으로 강조됩니다.

### 4.4 AI 객체 표시 (옵션)

![AI 객체 표시와 RTSP 탭](images/tab-rtsp.png)

상단 바의 **AI** 버튼(또는 RTSP 탭의 **영상 위에 AI 객체 표시**)을 켜면, 재생 중인 RTSP 스트림의 메타데이터 트랙(`application/vnd.onvif.metadata`)으로 오는 AI 객체를 영상 위에 그립니다. 켠 상태는 다음 실행 때도 유지됩니다.

| 항목 | 설명 |
| --- | --- |
| 상자 | `tt:Object` 의 `BoundingBox` 위치. 사람(Human) 초록, 차량(Vehicle) 주황, 얼굴 보라, 번호판 노랑, 그 밖은 하늘색 |
| 글자 | 종류(차량은 Car · Truck 등 세부 종류) · 확률 · 객체 ID(`#번호`) |
| 왼쪽 위 | `AI 객체 N` (현재 객체 수). 트랙이 없으면 `메타데이터 트랙 없음` |

* 좌표는 ONVIF 정규 좌표(-1 ~ 1)를 기본으로 하며, `Transformation` 이 있으면 그 값으로 변환합니다. 예전 펌웨어의 픽셀 좌표도 표시됩니다.
* 메타데이터가 1.5초 동안 오지 않으면 상자를 지웁니다.
* 프로파일에 메타데이터 구성이 없으면 트랙이 없으므로 표시되지 않습니다. 미디어 탭에서 메타데이터 구성이 있는 프로파일을 선택하세요.

### 4.5 큰 창으로 보기

영상을 **더블클릭**하거나 상단 바의 <img src="images/icons/v_expand.png" width="20"> 를 누르면 영상이 별도의 큰 창으로 옮겨집니다. 재생은 끊기지 않고 이어지며, 큰 창에서는 모든 버튼과 PTZ / 포커스가 표시됩니다.

* 큰 창은 최대화하거나 크기를 바꿀 수 있고, 창의 위치와 크기는 다음에 열 때도 유지됩니다.
* 다시 더블클릭하거나 <img src="images/icons/v_restore.png" width="20"> 또는 창 닫기(✕)를 누르면 영상이 왼쪽 아래로 돌아갑니다.
* 큰 창을 연 동안에도 메인 창의 탭은 그대로 사용할 수 있습니다.

---

## 5. 기능 탭

단위 테스트를 뺀 모든 탭은 위에 버튼과 입력 칸, 아래에 결과가 있습니다. 사이의 경계선을 끌어 높이를 조절할 수 있습니다. 결과는 응답 XML 을 트리로 보여주며, 값을 더블클릭하면 복사됩니다. **로그 보기** 를 누르면 해당 요청/응답이 로그 창에 열립니다.

### 5.1 장치

| 구역 | 기능 |
| --- | --- |
| 장치 정보 / 서비스 | GetDeviceInformation, GetServices, GetCapabilities, GetServiceCapabilities, GetScopes, GetWsdlUrl, GetEndpointReference, GetRelayOutputs, GetStorageConfigurations |
| 날짜 / 시간 | GetSystemDateAndTime, **PC 시각으로 맞춤**, **NTP 모드로**, GetNTP, SetNTP |
| 사용자 | GetUsers, CreateUsers, SetUser, DeleteUsers |
| 시스템 | GetSystemLog, GetSystemSupportInformation, SystemReboot, SetSystemFactoryDefault(Soft/Hard) |
| 펌웨어 | StartFirmwareUpgrade 후 받은 주소로 펌웨어 파일 업로드 |

> ⚠️ 재부팅 · 공장 초기화 · 펌웨어 업그레이드는 확인 창이 뜬 뒤 실행됩니다.

> 💡 MK 시리즈 비밀번호 규칙: 9~16자, 숫자 · 대문자 · 소문자 · 특수문자 모두 포함, 사용자 이름과 같으면 안 됨, 같은 문자 3번 연속 · 키보드 순서 4자 금지.

### 5.2 네트워크

GetHostname, GetNetworkInterfaces, GetNetworkProtocols, GetDNS, GetNTP, GetNetworkDefaultGateway, GetDiscoveryMode 조회와 호스트 이름, 검색 모드, IP / 게이트웨이 변경. IP 를 바꾸면 연결이 끊기므로 확인 후 실행됩니다.

### 5.3 미디어

![미디어 탭](images/tab-media.png)

* **프로파일 표**: 토큰 · 이름 · 코덱 · 해상도 · fps · kbps · PTZ/분석 연결 여부. 행을 선택하면 아래 요청에 그 프로파일이 쓰입니다.
* GetProfiles / GetStreamUri / GetSnapshotUri (Media, Media2 각각)
* 구성 조회: 비디오 소스, 인코더 구성, 인코더 인스턴스, 오디오, 메타데이터 구성 등
* **인코더 설정 (Media2)**: 해상도 · 코덱 · fps · 비트레이트 · 품질 · GOP 를 읽어 와 바꾼 뒤 **적용**. 적용하면 영상이 다시 연결됩니다.

### 5.4 RTSP

영상 재생과 별도로 RTSP 명령을 하나씩 보내 응답을 확인하는 탭입니다. 요청/응답 원문은 로그 창의 **RTSP** 종류로 기록됩니다.

| 구역 | 기능 |
| --- | --- |
| 스트림 주소 | 프로파일 선택, **GetStreamUri (Media / Media2)**, RTSP 주소(비어 있으면 자동으로 받음), 전송 방식(TCP 인터리브 / UDP), **인증 사용** |
| RTSP 명령 | OPTIONS, DESCRIBE, SETUP, PLAY, GET_PARAMETER, PAUSE, TEARDOWN, **전체 순서 실행**, 연결 끊기 |
| 트랙 (SDP) · 받은 RTP | DESCRIBE 로 받은 트랙(종류 · 코덱 · PT · 클럭 · control)과 트랙별 받은 패킷 · KB · 손실 수 (1초마다 갱신) |
| AI 객체 정보 | 받은 객체의 ID · 종류 · 확률 · 위치(영상 기준 %) · 받은 좌표. 메타데이터 이벤트(ObjectsMissing 등)도 표시 |

* 인증은 Digest(SHA-256 / MD5)를 자동으로 처리합니다. **인증 사용** 을 끄면 계정 없이 요청해 401 응답을 확인할 수 있습니다.
* **SETUP** 은 SDP 의 트랙마다 차례로 보냅니다(DESCRIBE 가 아직 없으면 먼저 실행). **SETUP 할 때 메타데이터 트랙 포함** 을 끄면 영상 · 음성만 SETUP 합니다.
* PLAY 중에는 세션이 끊기지 않도록 GET_PARAMETER 를 주기적으로 보냅니다.
* **전체 순서 실행**: OPTIONS → DESCRIBE → SETUP → PLAY → 5초 수신 → GET_PARAMETER → TEARDOWN 을 차례로 실행하고, 아래쪽에 단계별 결과와 트랙별 받은 RTP 수를 보여 줍니다.

### 5.5 이미징

![이미징 탭](images/tab-imaging.png)

탭을 열면 `GetImagingSettings` 와 `GetOptions` 로 현재 값과 범위를 자동으로 읽어 옵니다.

| 항목 | 설명 |
| --- | --- |
| Brightness / ColorSaturation / Contrast / Sharpness | 슬라이더 (범위는 GetOptions) |
| IR 컷 필터 · WDR · 역광 보정 · 노출 · 화이트밸런스 · 자동 포커스 | 모드 선택 |
| 적용 | 읽어 온 항목만 `SetImagingSettings` 로 전송 |
| 포커스 | Move Absolute / Continuous, Stop, 현재 위치 읽기 |

### 5.6 PTZ

![PTZ 탭](images/tab-ptz.png)

* 조회: GetNodes, GetConfigurations, GetConfigurationOptions, GetStatus, GetServiceCapabilities
* 줌 이동: 확대/축소 1초(ContinuousMove), Stop, AbsoluteMove, RelativeMove, GotoHomePosition, SetHomePosition
* 프리셋: 목록, 이동, 저장, 삭제

### 5.7 이벤트

![이벤트 탭](images/tab-event.png)

* GetEventProperties, GetServiceCapabilities
* **수신 시작**: `CreatePullPointSubscription` 후 `PullMessages` 를 반복 호출합니다. 45초마다 `Renew`, 중지하면 `Unsubscribe`.
* 받은 이벤트 표: 시각 · 토픽 · 소스 · 데이터

### 5.8 입출력 / 분석 / OSD

| 구역 | 기능 |
| --- | --- |
| 입출력 (DeviceIO) | GetRelayOutputs, 릴레이 ON/OFF, GetDigitalInputs, 오디오 입출력 조회 |
| 분석 (Analytics) | GetSupportedAnalyticsModules, GetAnalyticsModules, GetSupportedRules, GetRules |
| OSD (Media2) | GetOSDs, GetOSDOptions, 텍스트 OSD 만들기 / 삭제 |

### 5.9 Raw SOAP

서비스와 동작을 고르고 Body XML 을 직접 써서 보냅니다. 템플릿을 고르면 기본 Body 가 채워지고, WS-Security(UsernameToken) 를 켜고 끌 수 있습니다. 지원하지 않는 요청이나 잘못된 값을 시험할 때 사용합니다.

---

## 6. 단위 테스트

![단위 테스트 탭](images/tab-test.png)

### 6.1 실행

1. **대상**: `선택한 장치` 또는 `목록의 모든 장치` (필터로 보이는 장치만). 여러 장치는 동시에 실행됩니다.
2. 왼쪽 **테스트 항목** 트리에서 실행할 항목을 고릅니다.
3. **설정 변경 테스트 포함** 을 켜면 `변경/복구` 항목도 실행합니다. 값을 바꾼 뒤 확인하고 원래 값으로 되돌립니다.
4. **테스트 실행** 을 누릅니다. 위쪽에 성공 · 실패 · 건너뜀 수가 표시됩니다.

결과 행을 더블클릭하면 그 테스트의 요청/응답이 로그 창에 열립니다. 실행이 끝나면 결과가 `문서\mOnvif\test_날짜_시각.csv` 로 자동 저장되며, **보고서 저장** 으로 HTML 또는 CSV 를 따로 저장할 수 있습니다.

### 6.2 테스트 항목

| 분류 | 항목 |
| --- | --- |
| 장치 | GetSystemDateAndTime, GetDeviceInformation, GetServices, GetCapabilities, GetServiceCapabilities, GetScopes, GetUsers, GetSystemLog, 잘못된 비밀번호 거부 |
| 네트워크 | GetHostname, GetNetworkInterfaces, GetNetworkProtocols(RTSP 포함), GetDNS, GetNTP, GetNetworkDefaultGateway, GetDiscoveryMode |
| 미디어 | GetProfiles, GetStreamUri, GetVideoSources, GetVideoSourceConfigurations, GetVideoEncoderConfigurations, GetVideoEncoderConfigurationOptions, GetAudioSources, GetMetadataConfigurations, 스냅샷 JPEG 받기 |
| 미디어2 | GetProfiles, GetStreamUri, GetVideoEncoderConfigurationOptions, GetOSDs, GetOSDOptions |
| RTSP | OPTIONS(Public 에 DESCRIBE · SETUP · PLAY · TEARDOWN), 인증 없이 DESCRIBE → 401, DESCRIBE(Digest) · SDP, SDP 코덱 = 프로파일 인코더, SETUP · PLAY · GET_PARAMETER · TEARDOWN (TCP 인터리브 / UDP, RTP 버전 · PT · 손실 확인), 잘못된 Session 으로 PLAY → 454, 없는 경로 DESCRIBE → 404, 메타데이터 트랙 수신(AI 객체 XML 해석), 프로파일별 첫 프레임 수신 |
| 이미징 | GetImagingSettings, GetOptions, GetMoveOptions, GetStatus |
| PTZ | GetNodes, GetConfigurations, GetStatus, GetPresets (PTZ 없는 모델은 건너뜀) |
| 이벤트 | GetEventProperties, PullPoint 구독/수신/해지 |
| 입출력 · 분석 | GetRelayOutputs, GetDigitalInputs, GetSupportedAnalyticsModules, GetAnalyticsModules, GetSupportedRules, GetRules |
| 변경/복구 | SetHostname, SetImagingSettings 밝기, PTZ 프리셋 저장/이동/삭제, PTZ 줌 AbsoluteMove, 사용자 생성/삭제, OSD 생성/삭제, 인코더 비트레이트(Media2), 릴레이 ON/OFF |

---

## 7. 요청/응답 로그

![로그 창](images/dlg_log.png)

상단 **로그** 버튼이나 **Ctrl+L** 로 여는 별도 창입니다. 프로그램이 보낸 모든 요청이 기록됩니다.

| 항목 | 설명 |
| --- | --- |
| 검색 | 장치 · 동작 · 결과에 들어 있는 글자로 거르기 |
| 종류 | 전체 / SOAP / HTTP / DISCOVERY / RTSP / EVENT / TEST |
| 오류만 | 실패한 요청만 표시 |
| 자동 스크롤 | 새 항목이 오면 맨 아래로 이동 |
| 지우기 / 저장 | 로그 비우기 / 텍스트 파일로 저장 |
| 요청 · 응답 | 선택한 항목의 주소, 전체 XML(색 구분), HTTP 상태와 시간. **복사** 로 클립보드에 복사 |

> 💡 로그는 최근 5000건까지 보관합니다.

---

## 8. 문제 해결

| 증상 | 확인할 것 |
| --- | --- |
| 장치가 검색되지 않음 | 네트워크 카드 선택, 방화벽 규칙(설치 시 추가), 카메라의 ONVIF 검색 모드. IP 로 직접 추가 가능 |
| 상태가 `인증 실패` | 계정 확인 후 **계정 적용**. 로그 창의 응답(NotAuthorized) 확인 |
| 영상이 안 나옴 | TCP/UDP 전환, 프로파일 변경, 로그 창의 RTSP 항목 확인. RTSP 탭의 **전체 순서 실행** 으로 어느 단계에서 실패하는지 확인 |
| AI 상자가 안 나옴 | 영상 위 **AI** 버튼, 왼쪽 위 `메타데이터 트랙 없음` 표시(프로파일에 메타데이터 구성 필요), 카메라의 AI 분석 설정 |
| RTSP UDP 테스트에서 패킷 없음 | PC 방화벽(설치 시 mOnvif 규칙 추가), 카메라와 PC 사이 NAT · 라우터 |
| 스냅샷 실패 | 로그 창의 HTTP 항목(401 이면 계정) 확인 |
| 단위 테스트 일부 실패 | 결과 행 더블클릭 → 로그의 응답 확인. `변경/복구` 실패 시 해당 값이 복구됐는지 탭에서 다시 조회 |

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.12 | 최초 작성 (mOnvif v1.0) |
| v1.01 | 2026.12.12 | 새 아이콘 반영, 화면 다시 캡처, 설치·제거 아이콘 설명 추가 |
| v1.02 | 2026.12.14 | RTSP 탭(5.4), 영상 위 AI 객체 표시(4.4), RTSP 단위 테스트 추가 |
| v1.03 | 2026.12.18 | 개정 이력을 문서 끝으로 옮김 |
| v1.04 | 2026.12.19 | 영상을 목록 아래로 옮기고 큰 창 보기(4.5) 추가, 탭의 응답을 아래쪽으로, 화면 언어(2.3) 추가, 영상 위 버튼 아이콘 반영 |
