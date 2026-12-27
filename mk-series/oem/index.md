---
title: MK 시리즈 OEM 프로파일 가이드
description: MK 시리즈 IP 카메라의 OEM 프로파일(제조사·제품명·하드웨어 모델명, 기능 끄기, 초기 비밀번호, 설정 기본값) 작성·적용 방법과 설정 기본값 항목별 범위
---

# MK 시리즈 OEM 프로파일 가이드

{::options toc_levels="2..3" /}

> 이 문서는 **MK 시리즈 IP 카메라**를 고객사(OEM) 제품으로 바꾸는 **OEM 프로파일**을 설명합니다. 대상은 생산·영업·기술 지원 담당자입니다.
>
> OEM 프로파일로 바꿀 수 있는 것, 파일을 만드는 방법(장비 화면, 직접 작성), 장비에 올리는 방법, 적용 확인, 그리고 **설정 기본값으로 저장되는 각 값의 범위와 설명**을 다룹니다.

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. OEM 프로파일이란

OEM 프로파일은 같은 하드웨어를 고객사 제품으로 출하할 때 쓰는 **장비별 설정 파일**입니다. 펌웨어는 그대로 두고 파일 하나로 다음을 바꿉니다.

- 제조사·제품명·하드웨어 모델명
- 로그인 화면(문구, 배너, 배경 이미지)과 웹 화면의 기본 테마·하이라이트 색상
- 고객사 제품에서 쓰지 않는 기능 끄기(오디오, 녹화, MQTT, DDNS 등)
- 줌/포커스 렌즈 모듈 고정
- 공장 초기화 후의 초기 비밀번호
- 공장 초기화 후의 **설정 기본값**(언어, 시간대, 네트워크, 스트림, 이미지 등)

### 1.1 설정이 정해지는 순서

| 단계 | 어디에 | 누가 바꾸나 | 내용 |
| --- | --- | --- | --- |
| 모델 프로파일 | 펌웨어 안 | 제조사(펌웨어) | 하드웨어가 가진 기능, 해상도, 렌즈 모듈, 모델 기본값 |
| 모델 기본 OEM 프로파일 | 펌웨어 안 | 제조사(펌웨어) | 장비에 OEM 파일이 없을 때 쓰는 OEM 프로파일(아래 1.3) |
| **OEM 프로파일** | 장비 데이터 영역 `oem.json` | 생산·영업(웹에서 파일을 올림) | 제조사·제품명·하드웨어 모델명, 기능 끄기, 렌즈 모듈, 초기 비밀번호, 설정 기본값 |
| 사용자 설정 | 장비 설정 파일 | 사용자 | 공장 초기화하면 OEM 설정 기본값으로 돌아감 |

### 1.2 동작 규칙

- OEM 프로파일은 **모델에 있는 기능을 끄기만** 합니다. 모델에 없는 하드웨어를 켤 수는 없습니다.
- 끈 기능은 웹 메뉴, HTTP API, ONVIF(서비스·이벤트·능력치)에서 모두 사라집니다. VMS에서도 보이지 않습니다.
- 모델 id(예 `MK-5535`)는 바뀌지 않습니다. 펌웨어 업그레이드 파일은 OEM 제품명·하드웨어 모델명과 관계없이 원래 모델로 맞춥니다.
- OEM 프로파일은 **공장 초기화해도 남고**, 펌웨어 업그레이드로도 지워지지 않습니다.
- 적용·삭제는 **재부팅 뒤에** 반영됩니다(웹 화면이 알아서 재부팅합니다). '테마 / 색상'과 '로그인 화면'은 그 그룹의 '적용'으로 재부팅 없이 바로 바꿀 수 있습니다(4.2).
- **초기 비밀번호와 설정 기본값은 공장 초기화한 설정에만 들어갑니다.** 이미 쓰던 장비에 파일만 올리면 지금 비밀번호와 설정은 그대로입니다.
- 파일이 깨져 있으면 장비는 파일을 무시하고 모델 기본값으로 동작합니다.

### 1.3 모델 기본 OEM 프로파일

모든 모델은 펌웨어 안에 **기본 OEM 프로파일**을 가지고 출하됩니다. 장비에 OEM 파일이 없으면 이 프로파일이 적용됩니다(OEM 창과 `GET /api/v1/system/oem`의 적용 여부는 '적용된 OEM 프로파일 없음').

| 모델 | 기본 OEM 프로파일 |
| --- | --- |
| MK-5535 / MK-3590 / MK-2525 / MK-2625 / MK-2532 / MK-5555 / MK-5655 / MK-8515 | 녹화 켜짐(`hardware.recording: true`, v0.9.1부터. v0.8.0~v0.9.0은 꺼짐), 첫 로그인 비밀번호 변경 강제 꺼짐(`software.forcePasswordChange: false`) |

- 장비에 올린 OEM 파일은 이 기본 OEM 프로파일 **위에 합쳐집니다.** 파일에 적지 않은 항목은 기본 OEM 프로파일 값 그대로입니다.
- 그래서 녹화를 쓰지 않는 제품은 OEM 파일에 `"hardware": { "recording": false }`를, 첫 로그인 때 비밀번호를 바꾸게 하려면 `"software": { "forcePasswordChange": true }`를 **직접 적어야** 합니다. 기본 OEM 프로파일이 끈 기능은 1.2의 '끄기만' 규칙과 달리 OEM 파일로 다시 켤 수 있습니다(모델 하드웨어에 있는 기능만).
- OEM 창의 '기본 프로파일 불러오기'는 이 기본 OEM 프로파일 값을 불러옵니다.

## 2. 바꿀 수 있는 항목

### 2.1 정보 (`information`)

| 항목 | JSON 키 | 범위 | 표시되는 곳 |
| --- | --- | --- | --- |
| 제조사 | `information.manufacturer` | 1~64자 | 웹 장치 정보, ONVIF `GetDeviceInformation`, VMS 검색 목록 |
| 제품명 | `information.productName` | 1~64자, 적은 그대로 씀(예 `AC-CAM_V100`). 생략하면 `MK-E-CAM_V100` | 웹 장치 정보, 장치 검색. 제품 모델명의 앞부분 |
| 하드웨어 모델명 | `information.hardwareModel` | 1~64자. 생략하면 `MK-E5535` 등 | 웹 장치 정보, ONVIF `Model`(v0.9.8-aa9c657부터)과 `HardwareId`, 장치 검색 툴의 모델. 제품 모델명의 뒷부분. `deviceName`이 없으면 장치 이름 기본값 |
| 장치 이름 | `information.deviceName` | 1~64자. 생략하면 하드웨어 모델명 (v0.9.1부터) | 장치 이름 기본값: 웹 왼쪽 위·장치 정보의 이름, 로그인 화면, ONVIF name scope |
| 로그인 화면 문구 | `information.loginTitle` | 1~64자, 생략하면 장치 이름 | 로그인 창 위 |
| 로그인 화면 문구 사용 | `information.showLoginTitle` | 불리언, 기본 `true` | `false`면 로그인 화면에 문구를 표시하지 않음 |
| 로그인 배너 이미지 | `information.loginBanner` | PNG, 최대 128KB, 권장 400×150 | 로그인 창 위(문구가 있으면 문구 위). 창보다 넓으면 창 폭에 맞춰 줄임 |
| 로그인 배경 이미지 | `information.loginImage` | JPG, 최대 512KB, 권장 1920×1080 | 로그인 창과 초기 비밀번호 변경 화면의 배경. 비율을 유지해 꽉 채우고 넘치는 부분은 잘림 |
| 로그인 화면 사용 | `information.useLogin` | 불리언, 기본 `true` | `false`면 위 네 항목을 보관만 하고 기본값으로 표시 |
| 기본 색상 테마 | `information.theme` | `dark`(기본) / `light` | 웹 화면의 기본 테마. 사용자가 브라우저에서 고른 테마가 우선 |
| 하이라이트 색상 | `information.accent` | `#rrggbb`. 빈 값은 테마의 기본 색(남색) | 버튼, 선택 표시, 링크, 막대의 색 |
| 테마 / 색상 사용 | `information.useTheme` | 불리언, 기본 `true` | `false`면 테마와 색상을 보관만 하고 기본값으로 표시 |

- 제품 모델명(ONVIF hardware scope, UPnP)은 따로 정하지 않습니다. **제품 모델명 `<제품명> <하드웨어 모델명>`**(예 `AC-CAM_V100 AC-5000`)으로 만들어집니다.
- 장치 이름(웹 왼쪽 위, ONVIF name scope)의 기본값은 `information.deviceName`이고, 없으면 하드웨어 모델명입니다. 장비에서 바꾼 이름은 공장 초기화하면 이 기본값으로 돌아갑니다. OEM 창 정보 탭의 '장치 이름'에 넣습니다(비워 두면 하드웨어 모델명).
- 로그인 화면 이미지와 테마·색상 항목은 v0.9.8부터 있습니다. **이 항목이 든 파일은 v0.9.7까지의 펌웨어가 모르는 키로 거부합니다.** 예전 펌웨어 장비에는 이 항목을 뺀 파일을 쓰십시오.
- 이미지는 파일 안에 base64로 들어가므로 OEM 파일 하나로 다른 장비에 그대로 적용됩니다. 손으로 쓰지 말고 OEM 창에서 올려 'PC로 저장'으로 만드십시오.
- v0.9.0 전에 만든 파일의 `information.model`은 오류 없이 받아들이지만 쓰지 않으며, 다시 저장하면 빠집니다. 고객사 파일은 `productName`과 `hardwareModel`로 다시 만드십시오.

### 2.2 하드웨어 기능 (`hardware`)

| 항목 | JSON 키 | 값 | `false`로 하면 |
| --- | --- | --- | --- |
| 오디오 | `hardware.audio` | 불리언 | 마이크·스피커, 듣기/말하기, 오디오 메뉴가 사라짐 |
| 디지털 입력 | `hardware.digitalInput` | 불리언 또는 개수 | DI가 사라짐. 숫자를 주면 그 개수까지만(모델 개수 이하) |
| 릴레이 출력 | `hardware.relayOutput` | 불리언 또는 개수 | 릴레이·이벤트 동작이 사라짐. 숫자를 주면 그 개수까지만 |
| 녹화 | `hardware.recording` | 불리언, 모델 기본 `true`(1.3) | 녹화·재생·SD 카드 메뉴가 사라짐 |
| 렌즈 모듈 | `hardware.lens` | 모듈 id 또는 `none` | 줌/포커스 모듈을 고정. 유지보수 화면의 모듈 선택이 사라짐. 생략하면 장비에서 고른 모듈 |

MK-5535의 모듈 id는 `yt30028`, `yt30017`입니다.

### 2.3 소프트웨어 기능 (`software`)

| 항목 | JSON 키 | 값 | 설명 |
| --- | --- | --- | --- |
| 첫 로그인 비밀번호 변경 강제 | `software.forcePasswordChange` | 불리언, 모델 기본 `false`(1.3) | `true`면 공장 초기화 후 첫 로그인 때 '초기 비밀번호 변경' 화면이 나오고, 비밀번호를 정하기 전에는 웹·장치 검색 외의 서비스(RTSP, ONVIF 등)가 꺼져 있음. `false`면 초기 비밀번호(규칙에 맞지 않는 `1234` 포함)로 바로 사용. 빈 비밀번호는 항상 변경 강제 |
| 초기 비밀번호 | `software.defaultPassword` | 문자열(비밀번호 규칙) | 공장 초기화 후 `admin` 비밀번호. 생략하면 펌웨어 기본 비밀번호(`1234`) |
| 줌·포커스 | `software.zoomFocus` | 불리언 | `false`면 전동 렌즈 줌·포커스·PTZ가 사라짐 |
| MQTT | `software.mqtt` | 불리언 | `false`면 MQTT 메뉴·ONVIF 이벤트 브로커가 사라짐 |
| ONVIF 인증 선택 | `software.onvifAuthOption` | 불리언 | `false`면 ONVIF 인증이 항상 필수, '인증 필수' 옵션이 숨겨짐 |
| ONVIF WS-Security | `software.onvifWsSecurity` | 불리언 | `false`면 WS-Security를 끄고 HTTP Digest만 사용 |
| RTSP 인증 선택 | `software.rtspAuthOption` | 불리언 | `false`면 RTSP 인증이 항상 필수, '인증 필수' 옵션이 숨겨짐 |
| RTSP Basic 인증 | `software.rtspBasicAuth` | 불리언 | `false`면 Basic을 끄고 Digest만 사용 |
| DDNS | `software.ddns` | 불리언 | `false`면 DDNS 메뉴가 사라짐 |

- 생략한 항목은 모델 기본값입니다. 바꿀 것만 적어도 됩니다.
- 불리언은 `true`/`false`, `1`/`0`, `on`/`off`, `yes`/`no` 모두 됩니다.
- **모르는 키는 거부합니다**(오타 방지). 거부되면 키 이름과 대소문자를 확인합니다.
- 비밀번호 규칙: 9~16자, 숫자·영문 대문자·영문 소문자·특수문자를 각각 1자 이상, 사용자 이름과 같으면 안 됨, 같은 문자 3번 이상 연속 금지(예 `aaa`, `111`), 키보드 연속 4자 이상 금지(웹 화면이 입력할 때 위반 규칙을 알려 줍니다).

### 2.4 설정 기본값 (`defaults`)

공장 초기화했을 때 장비가 시작하는 설정입니다. 설정 문서 여섯 개에서 다음 키를 바꿀 수 있습니다. 항목별 범위와 설명은 [8장](#8-설정-기본값-항목별-범위와-설명)에 있습니다.

| 설정 문서 | 바꿀 수 있는 키 |
| --- | --- |
| `device` (시스템·네트워크·서비스) | `webLanguage`, `dateTime`, `ntp`, `networkInterface`, `gateway`, `dns`, `hostname`, `protocols`, `discoveryMode`, `upnp`, `ipSearch`, `zeroConfiguration`, `onvif`, `rtsp`, `loginSecurity` |
| `media` (영상·오디오) | `videoEncoders`, `audio`, `osds`, `profiles` |
| `imaging` (이미지) | 모든 키 |
| `analytics` (모션 감지) | 모든 키 |
| `ai` (AI 객체 감지) | 모든 키 |
| `recording` (녹화) | 모든 키 |

- 사용자·비밀번호·인증서는 여기서 바꿀 수 없습니다(초기 비밀번호는 `software.defaultPassword`).
- 값은 장비 기본값 위에 덮어씁니다(JSON merge-patch). 객체는 합쳐지고, **배열은 통째로 바뀝니다**(예: `videoEncoders`는 모든 스트림을 적어야 합니다).
- 적용할 때 장비가 값을 실제 설정 형식으로 읽어 보고, 형식이 맞지 않으면 파일 전체를 거부합니다.
- 키 이름과 값의 형식을 손으로 맞추기는 어렵습니다. **3.1처럼 장비에서 설정을 맞춘 뒤 '현재 설정값을 기본값으로'로 만드는 방법을 권합니다.**

## 3. OEM 파일 만들기

### 3.1 장비 화면에서 만들기 (권장)

시험 장비 한 대에서 원하는 상태를 만들어 파일로 받은 뒤, 같은 모델의 다른 장비에 올립니다.

1. **설정을 맞춥니다.** 시험 장비의 웹 설정 화면에서 출하할 설정(웹 언어, 시간대·NTP, 네트워크, 서비스, 스트림, OSD, 이미지, 모션 감지, AI 객체 감지, 녹화 등)을 원하는 값으로 바꿉니다.
2. **OEM 창을 엽니다.** 관리자로 로그인 → **설정 › 시스템 › 장치 정보** → **제품 모델명을 더블클릭**합니다. OEM 프로파일 창이 새 창으로 열립니다(브라우저의 팝업 차단을 풀어 둡니다).
3. **OEM 프로파일 탭**
   - '기본 프로파일 불러오기'로 모델 기본 OEM 프로파일(1.3)에서 시작합니다(이미 적용된 OEM에서 고치려면 '적용 프로파일 불러오기'). 버튼 옆에 지금 탭에 보이는 값이 '표시 중: 기본 프로파일' / '표시 중: 적용 프로파일'로 나옵니다. 적용된 OEM 파일이 없으면 '적용 프로파일 불러오기'는 누를 수 없습니다.
   - 제조사·제품명·하드웨어 모델명을 입력하고(두 이름으로 만들어지는 제품 모델명이 아래에 바로 보입니다), 끌 기능의 체크를 풉니다. 렌즈 모듈을 고정하려면 고릅니다.
   - **테마 / 색상**: '사용'을 켜고 기본 색상 테마와 하이라이트 색상을 고릅니다. 색 견본을 누르거나 '직접 지정'을 켜고 원하는 색을 고르면 이 창에서 바로 미리 볼 수 있습니다.
   - **로그인 화면**: '사용'을 켜고 문구, 배너 이미지, 배경 이미지를 정합니다. 문구의 '사용'을 끄면 로그인 화면에 문구가 나오지 않습니다. '이미지 삭제' 후 적용하면 이미지가 없어집니다.
4. **설정 기본값 탭**
   - **계정**: 초기 비밀번호(admin)를 켜고 입력하면 공장 초기화 후 그 비밀번호가 됩니다. 끄면 펌웨어 기본 비밀번호(`1234`)입니다. 첫 로그인 때 바꾸게 할지는 OEM 프로파일 탭의 '첫 로그인 비밀번호 변경 강제'로 정합니다. 규칙에 맞지 않으면 바로 경고합니다.
   - **'현재 설정값을 기본값으로'**를 누릅니다. 1단계에서 맞춘 지금 설정을 설정 기본값으로 가져옵니다.
   - 아래 **'장비 기본값과 다른 설정'** 목록에 장비 기본값과 다른 항목이 `문서.키`(예 `device.webLanguage`, `imaging.ext`)로 나옵니다. 값 하나짜리 항목은 `기본값 → 새 값`도 함께 보입니다.
   - 기본값으로 넣지 않을 항목은 **체크를 풉니다.** 체크를 푼 항목은 장비 기본값을 씁니다.
   - '기본 설정값 불러오기'는 장비 원래 기본값으로, '적용 설정값 불러오기'는 지금 적용된 OEM 기본값으로 되돌립니다. 적용된 OEM 파일에 설정 기본값이 없으면 '적용 설정값 불러오기'는 누를 수 없습니다. 버튼 옆에 '표시 중: 기본 설정값' / '적용 설정값' / '현재 설정값'이 나옵니다.
5. **PC로 저장**: 두 탭을 합친 OEM 파일을 받습니다. 파일 이름은 `oem_<하드웨어 모델명>(<모델 id>)_<제조사>.json`입니다(예 `oem_AC-5000(MK-5535)_ACME.json`).
   - 이 파일에는 바꾸지 않은 항목도 모두 들어갑니다. 장비에 적용할 때는 장비 기본값과 다른 값만 저장됩니다.
   - 장비에 이미 저장된 초기 비밀번호는 파일에 들어가지 않습니다. 배포할 파일에는 초기 비밀번호를 화면에서 다시 입력한 뒤 저장합니다.
6. 이 장비에도 적용하려면 **적용**을 누릅니다(4.2).

> **장비마다 달라야 하는 값에 주의하십시오.** 고정 IP 주소(`device.networkInterface`), 게이트웨이, 호스트 이름처럼 장비마다 다른 값을 기본값에 넣으면, 이 파일을 받는 모든 장비가 같은 값으로 시작합니다. 같은 네트워크에 여러 대를 설치하면 IP가 충돌합니다. 이런 항목은 체크를 풀거나, 1단계에서 DHCP로 둔 상태로 만듭니다. 항목별 주의 사항은 8장의 '주의' 표시를 봅니다.


> 초기 비밀번호가 든 OEM 파일에는 비밀번호가 평문으로 들어 있습니다. 배포·보관에 주의합니다. 장비에 올린 뒤에는 암호화해서 저장합니다.

### 3.2 직접 작성하기 (정보·기능만)

```json
{
  "information": { "manufacturer": "ACME", "productName": "AC-CAM_V100", "hardwareModel": "AC-5000", "deviceName": "ACME Camera" },
  "hardware": { "audio": false, "lens": "yt30028" },
  "software": { "defaultPassword": "Acme!cam2026", "mqtt": false, "ddns": false },
  "defaults": { "device": { "webLanguage": "en", "dateTime": { "timeZone": "GMT0BST,M3.5.0/1,M10.5.0" } } }
}
```

- UTF-8로 저장합니다(BOM 있어도 됨). 파일 이름은 자유지만 `.json`(또는 `.xml`)으로 끝나야 합니다. 크기는 이미지를 빼고 64KB 이하입니다.
- 주석은 쓸 수 없습니다.

XML로도 쓸 수 있습니다. 루트는 `<Oem>`(`<OemTool>`도 허용)이고, 키 이름은 첫 글자를 대문자로 씁니다. 설정 기본값은 `<Defaults>` 안에 JSON으로 넣습니다.

```xml
<?xml version="1.0" encoding="utf-8"?>
<Oem>
  <Information><Manufacturer>ACME</Manufacturer><ProductName>AC-CAM_V100</ProductName><HardwareModel>AC-5000</HardwareModel><DeviceName>ACME Camera</DeviceName></Information>
  <Hardware><Audio>0</Audio><Lens>yt30028</Lens></Hardware>
  <Software><DefaultPassword>Acme!cam2026</DefaultPassword><Mqtt>0</Mqtt><Ddns>0</Ddns></Software>
  <Defaults><![CDATA[{ "device": { "webLanguage": "en" } }]]></Defaults>
</Oem>
```

## 4. 장비에 올리기

### 4.1 펌웨어 업그레이드 화면으로 (여러 대, 생산)

1. 관리자로 로그인 → **설정 › 시스템 › 유지보수 › 펌웨어 업그레이드**.
2. OEM 파일(`.json`/`.xml`)을 고르고 업그레이드를 누릅니다.
3. 장비가 파일을 검사하고(형식, 키, 값, 설정 기본값을 실제 설정 형식으로 읽어 봄) 통과하면 저장 후 재부팅합니다. 잘못된 파일은 이유를 보여 주고 아무것도 바꾸지 않습니다.

자동화할 때는 HTTP API로 같은 주소에 올립니다: `POST /api/v1/system/firmware`(본문 첫 글자가 `{` 또는 `<`이면 OEM 파일로 처리). [mInstaller](../../mInstaller/)의 펌웨어 일괄 업그레이드에서도 OEM 파일을 올릴 수 있습니다.

**펌웨어와 함께 올리기** (v0.9.8-0ad9e11부터): '펌웨어 파일'에 `.mkfw`를, 'OEM 프로파일 파일 (선택)'에 OEM 파일을 고르고 업그레이드합니다. 재부팅 한 번으로 둘 다 적용합니다. 하나라도 잘못되면 이유를 보여 주고 둘 다 적용하지 않습니다.

- 장비에 이미 이 기능이 있는 펌웨어가 들어 있어야 합니다. 없으면 펌웨어를 먼저 올립니다.
- OEM 파일은 지금 실행 중인 펌웨어가 검사합니다. 새 펌웨어에서 처음 생긴 항목이 있으면 모르는 키로 보고 거부하므로, 이때도 펌웨어를 먼저 올립니다.
- 여러 대는 mInstaller2 v1.05부터 업그레이드 창에서 함께 올릴 수 있습니다([mInstaller2 매뉴얼](../../mInstaller/) 8장). API는 [HTTP API](../api/) 8.3절을 봅니다.

### 4.2 OEM 창으로 (한 대, 조정)

장치 정보의 제품 모델명 더블클릭 → OEM 창에서 값을 고친 뒤 버튼을 누릅니다.

| 버튼 | 동작 |
| --- | --- |
| 적용 | 두 탭의 값을 저장하고 재부팅. 설정 기본값은 장비 기본값과 다른 값만 저장 |
| '테마 / 색상'·'로그인 화면' 그룹의 적용 | 그 그룹만 저장하고 재부팅 없이 바로 반영(v0.9.8부터). 이미 열려 있는 다른 브라우저는 새로 고칠 때 바뀜. 자동화할 때는 `PUT /api/v1/system/oem/look`에 `{"information": {...}}`로 바꿀 키만 보냄(`null`은 기본 프로파일 값으로 되돌림) |
| 적용 후 공장 초기화 (체크) | 적용과 함께 설정을 지우고 새 기본값으로 바로 시작(네트워크·사용자 포함) |
| 삭제 | OEM 프로파일 전체를 지우고 모델 기본으로 재부팅(사용자 설정은 남음) |
| 공장 초기화 | 설정 초기화. OEM 프로파일은 남고 OEM 초기 비밀번호·설정 기본값으로 시작 |
| PC로 저장 | 화면 값을 파일로 저장 |

### 4.3 출하 순서 (권장)

1. 펌웨어를 최신으로 올립니다.
2. OEM 파일을 올립니다(4.1). 장비가 재부팅합니다. 1과 2는 한 번에 할 수 있습니다(4.1 펌웨어와 함께 올리기).
3. **공장 초기화**합니다. OEM 초기 비밀번호와 설정 기본값은 공장 초기화한 설정에만 들어갑니다.
4. 5장으로 확인합니다.

생산 라인 전체 순서는 [생산 모드 가이드](../production/)를 봅니다.

## 5. 적용 확인

| 확인 | 방법 | 기대 결과 |
| --- | --- | --- |
| 적용 여부 | OEM 창 또는 `GET /api/v1/system/oem` | '적용된 OEM 프로파일이 있습니다' |
| 제조사·제품명·하드웨어 모델명 | 웹 장치 정보, 장치 검색, VMS 검색·장치 정보 | OEM 값. VMS의 모델명은 `<제품명> <하드웨어 모델명>` |
| 끈 기능 | 웹 메뉴(오디오·녹화·MQTT·DDNS·PTZ 등), VMS의 오디오·PTZ·릴레이 | 보이지 않음 |
| 렌즈 모듈 | 설정 › 시스템 › 유지보수 | 모듈 선택이 없음. 줌 범위가 그 모듈에 맞음 |
| 인증 옵션 | 설정 › 네트워크 › 서비스 › ONVIF / RTSP | 끈 옵션이 숨겨짐. 비밀번호 없는 RTSP·ONVIF 접속이 거부됨 |
| 초기 비밀번호 | 공장 초기화 후 첫 접속 | `forcePasswordChange: true`면 초기 상태 화면에 OEM 초기 비밀번호 입력 칸. `false`(모델 기본)면 그 비밀번호로 바로 로그인 |
| 녹화 | 웹 메뉴 | `hardware.recording: false`를 적었으면 녹화 재생·설정 › 녹화 메뉴가 보이지 않음. 적지 않으면 모델 기본대로 보임 |
| 설정 기본값 | 공장 초기화 후 각 설정 화면 | OEM 기본값(언어, IP, 스트림, 이미지 등) |
| 유지 | 펌웨어 업그레이드, 공장 초기화 후 | OEM 프로파일이 남아 있음 |

## 6. 렌즈 모듈을 바꿀 때

OEM 파일로 줌/포커스 모듈이 바뀌면(적용 또는 삭제), 다음 시작 때 줌/포커스 설정(프리셋, 홈, 포커스 설정)이 초기화되고 재부팅 후 렌즈를 초기화합니다. 출하 전에 프리셋을 미리 넣어 두었다면 OEM 파일을 올린 뒤 다시 넣습니다.

## 7. 문제 해결

| 증상 | 원인 · 조치 |
| --- | --- |
| `OemInvalid: unknown key "…"` / `unknown section "…"` | 키·구역 이름 오타. 2장의 이름과 대소문자 확인 |
| `OemInvalid: defaults.<문서>: "…" cannot be set` | 설정 기본값에서 바꿀 수 없는 키(2.4) |
| `OemInvalid: defaults.<문서>: …` (형식 오류) | 값의 형식이 맞지 않음(문자열 자리에 숫자 등). 8장의 형식 확인. 장비 화면에서 만든 파일을 쓰면 생기지 않음 |
| `OemInvalid: file too large` | 이미지를 빼고 64KB 이하로 |
| 펌웨어와 함께 올렸더니 `firmware: file size does not match`로 거부됨 | 장비의 펌웨어가 함께 올리기를 지원하지 않음. 펌웨어를 먼저 올린 뒤 OEM 파일을 올림(4.1) |
| 모델명 등이 바뀌지 않음 | 재부팅 전이거나 파일이 깨져 무시됨. 다시 올림. v0.9.0부터는 `information.model`을 쓰지 않으므로 `productName`·`hardwareModel`로 고침 |
| 초기 비밀번호가 적용되지 않음 | 공장 초기화를 하지 않음(4.3). 또는 비밀번호 규칙 위반으로 거부됨 |
| 설정 기본값이 반영되지 않음 | 공장 초기화를 하지 않음. 또는 바꿀 수 없는 키(2.4) |
| 여러 장비가 같은 IP로 시작함 | 고정 IP가 설정 기본값에 들어감. `device.networkInterface`를 빼고 다시 만듦(3.1 주의) |
| 기능을 켰는데 메뉴가 없음 | 모델에 없는 하드웨어. OEM은 끄기만 함 |
| 녹화 메뉴가 없음 | OEM 파일에 `hardware.recording: false`가 있거나, 모델 기본이 녹화를 끄던 v0.8.0~v0.9.0 펌웨어. OEM 파일에 `hardware.recording: true`를 적어 올리거나 펌웨어를 업데이트 |
| 공장 초기화 후 비밀번호 변경 화면이 나오지 않음 | 모델 기본은 변경 강제 꺼짐(1.3). 필요하면 `software.forcePasswordChange: true`를 적어 올림 |
| OEM 창이 열리지 않음 | 관리자가 아니거나 브라우저 팝업 차단 |
| OEM을 지우고 싶음 | OEM 창 › 삭제. 모델 기본으로 재부팅(사용자 설정은 남음) |

## 8. 설정 기본값 항목별 범위와 설명

`defaults`에 넣을 수 있는 값을 문서별로 정리했습니다. 기본값 열은 OEM 프로파일을 적용하지 않은 **MK-5535**의 공장 기본값입니다(모델마다 다른 값은 표 아래에 따로 적었습니다).

- **범위**는 웹·ONVIF에서 바꿀 때 장비가 검사하는 값입니다. OEM 파일을 올릴 때는 형식만 검사하므로 범위를 지켜 작성합니다.
- 키 경로의 `[]`는 배열, `[i]`는 배열의 i번째 항목입니다. **배열은 통째로 바뀌므로** 일부 항목만 적으면 나머지가 사라집니다.
- '저장만 됨'으로 적은 항목은 ONVIF 호환을 위해 값만 보관하고 동작에는 영향이 없습니다.
- '내부값'으로 적은 항목은 바꾸지 않습니다.

### 8.1 device 문서 (시스템·네트워크·서비스)

#### 8.1.1 device.webLanguage / dateTime / ntp / hostname

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| webLanguage | 문자열 | `ko`, `en`, `ja`, `fr`, `es`, `de`, `zh-CN`, `zh-TW` | `"ko"` | 웹 UI 기본 언어 |
| dateTime.dateTimeType | 문자열 | `NTP` / `Manual` | `"NTP"` | 시각 동기 방식. Manual이면 NTP를 쓰지 않음(공장 초기화 후 시계는 맞춰지지 않음) |
| dateTime.daylightSavings | bool | true/false | false | false면 timeZone의 서머타임 규칙 부분을 떼고 표준시만 사용 |
| dateTime.timeZone | 문자열 | POSIX TZ (63자 이하, 정규식 검사). 웹 목록 예: `KST-9`, `UTC0`, `CET-1CEST,M3.5.0,M10.5.0/3`, `EST5EDT,M3.2.0,M11.1.0` | `"KST-9"` | 시간대 |
| ntp.fromDHCP | bool | true/false | false | 저장만 됨. DHCP 옵션 42를 쓰지 않으므로 동작에 영향 없음 |
| ntp.ntpManual[] | 문자열 배열 | 호스트명 또는 IPv4/IPv6. 검사 없음. 웹은 1개만 편집 | `["pool.ntp.org"]` | NTP 서버 목록(비면 pool.ntp.org) |
| hostname.fromDHCP | bool | true/false | false | true면 호스트명을 설정하지 않음(커널 기본 유지). 웹 설정은 항상 false로 저장 |
| hostname.name | 문자열 | 웹/ONVIF: 1~63자, 영문·숫자·`-`. OEM/시작 시에는 검사 없음 | `"MK-5535"` (모델 id) | 장비 호스트 이름(DHCP·mDNS에 쓰임). 기본값은 **MAC 등으로 만들지 않고 모델 id 고정**(OEM이 모델명을 바꿔도 `MK-5535`). mDNS 이름만 기본값일 때 MAC 끝 6자리를 붙임(예 `MK-5535-D21559.local`, v0.9.6부터) |

#### 8.1.2 device.networkInterface / gateway / dns  (장치별 값 — 주의)

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| networkInterface.token | 문자열 | `eth0` (리눅스 인터페이스 이름) | `"eth0"` | **내부값, 바꾸지 말 것.** 다른 값이면 네트워크 적용 실패 |
| networkInterface.enabled | bool | true/false | true | 저장만 됨(코드에서 참조 없음) |
| networkInterface.mtu | 정수 | 576~9000 (코드), 웹 576~1500 | 1500 | MTU. 범위 밖이면 시작 시 네트워크 설정 전체가 적용되지 않음 |
| networkInterface.ipv4.enabled | bool | true/false (ipv4·ipv6 둘 다 false 불가) | true | IPv4 사용 |
| networkInterface.ipv4.dhcp | bool | true/false | true | true: DHCP, false: manual 고정 주소 |
| networkInterface.ipv4.manual[] | 배열 {address, prefixLength} | address IPv4, prefixLength 1~32. 웹은 1개만 | `[]` | 고정 IPv4 주소. **장치마다 달라야 함 — OEM 기본값에 넣으면 모든 장치가 같은 IP로 뜸** |
| networkInterface.ipv6.enabled | bool | true/false | true | IPv6 사용 |
| networkInterface.ipv6.acceptRouterAdvert | bool | true/false | true | 라우터 광고(RA) 수신 |
| networkInterface.ipv6.dhcp | 문자열 | `Auto` / `Stateful` / `Stateless` / `Off` | `"Auto"` | DHCPv6: Off=사용 안 함, Stateless=DNS 등 정보만, Auto·Stateful=주소 받음 |
| networkInterface.ipv6.manual[] | 배열 {address, prefixLength} | IPv6, prefixLength 1~128 | `[]` | 고정 IPv6 주소. **장치별 값** |
| gateway.ipv4Address[] | 문자열 배열 | IPv4 (첫 번째만 사용) | `[]` | 기본 게이트웨이(고정 IP일 때). **현장별 값** |
| gateway.ipv6Address[] | 문자열 배열 | IPv6 | `[]` | IPv6 기본 게이트웨이 |
| dns.fromDHCP | bool | true/false | true | DHCP가 준 DNS 사용 |
| dns.searchDomain[] | 문자열 배열 | 도메인 이름 형식 | `[]` | DNS 검색 도메인 |
| dns.dnsManual[] | 배열 {type, address} | type `IPv4`/`IPv6`, address 해당 형식 | `[]` | 수동 DNS 서버. **현장별 값** |

#### 8.1.3 device.protocols / discoveryMode / upnp / ipSearch / zeroConfiguration

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| protocols[] | 배열 {name, enabled, port[]} | name은 `HTTP`, `HTTPS`, `RTSP`만. **배열 통째 교체이므로 3개 모두 넣을 것** | HTTP 80 / HTTPS 443 / RTSP 554, 모두 enabled | 서비스 포트 |
| protocols[].port[] | 정수 배열 | 1~65535 (첫 번째만 사용). 웹 1~65535. SSH 포트(기본 2222)와 달라야 함 | 80 / 443 / 554 | 웹·ONVIF·RTSP 포트. 시작 시 읽음 |
| protocols[].enabled | bool | true/false | true | **서버를 끄지 않음.** 검색 응답(SSDP/mDNS/장치검색)·ONVIF 보고에서만 빠짐 |
| discoveryMode | 문자열 | `Discoverable` / `NonDiscoverable` | `"Discoverable"` | ONVIF WS-Discovery 응답 여부 |
| upnp | bool | true/false | true | UPnP(SSDP) 응답 |
| ipSearch | bool | true/false | true | 전용 장치 검색 도구 응답(암호화, UDP 10090) |
| zeroConfiguration | bool | true/false | true | 링크 로컬 주소(169.254.x.x) + mDNS |

SSH(사용, 포트)는 설정 기본값으로 정할 수 없습니다. 출하 상태는 항상 꺼짐, 포트 2222이며 웹(설정 › 네트워크 › 서비스 › SSH)에서 켭니다.

#### 8.1.4 device.onvif

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| onvif.enabled | bool | true/false | true | 끄면 SOAP 응답·WS-Discovery 없음 |
| onvif.requireAuth | bool | true/false. OEM software.onvifAuthOption이 꺼져 있으면 항상 true로 강제 | true | ONVIF 인증 요구(끄면 인증 없이 모든 동작 — 보안상 비권장) |
| onvif.wsSecurity | bool | true/false. onvifWsSecurity 꺼짐이면 false 강제 | true | WS-Security UsernameToken 허용 |
| onvif.httpDigest | bool | true/false. requireAuth=true면 wsSecurity·httpDigest 중 하나는 true | true | HTTP Digest 허용 |
| onvif.timeToleranceSec | 정수 | 0~86400 (0=검사 안 함) | 0 | UsernameToken Created와 장치 시각 허용 차이(초) |
| onvif.maxClients | 정수 | 2~64 | 16 | 동시 HTTP 클라이언트(재시작 후 적용) |
| onvif.maxSubscriptions | 정수 | 1~100 | 10 | 이벤트 구독 최대 수 |
| onvif.subscriptionMaxSec | 정수 | 60~86400 | 600 | 구독 최대 유지 시간(초, 갱신 전) |

#### 8.1.5 device.rtsp

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| rtsp.requireAuth | bool | true/false. OEM rtspAuthOption 꺼짐이면 true 강제 | true | RTSP Digest 인증 요구 |
| rtsp.rtpPortBase | 정수 | 짝수, 1024~64735 | 22000 | UDP RTP/RTCP 시작 포트(세션당 8개) |
| rtsp.udp | bool | true/false | true | RTP over UDP(유니캐스트) |
| rtsp.tcp | bool | true/false | true | RTSP 연결 안 인터리브 |
| rtsp.http | bool | true/false | true | RTSP over HTTP 터널 |
| rtsp.websocket | bool | true/false | true | RTSP over WebSocket(**웹 라이브 영상에 필요**) |
| rtsp.multicast | bool | true/false. udp·tcp·http·websocket·multicast 중 하나 이상 true | false | RTP 멀티캐스트 허용 |
| rtsp.maxSessions | 정수 | 1~16 (MK-2625·MK-5655는 1~12) | 16 (MK-2625·MK-5655 12) | 동시 RTSP 세션(웹 라이브 포함). 더 큰 값을 넣으면 최대값으로 동작 |
| rtsp.sessionTimeoutSec | 정수 | 10~3600 | 60 | 클라이언트 무응답 시 세션 종료(초) |
| rtsp.rtsps | bool | true/false | false | RTSP over TLS(rtsps://, 웹 인증서) |
| rtsp.rtspsPort | 정수 | 1~65535, 사용 중인 HTTP/HTTPS/RTSP 포트, SSH 포트(기본 2222)와 달라야 함 | 322 | RTSPS 포트(RTSP 서버 시작 시 읽음) |
| rtsp.basicAuth | bool | true/false. OEM rtspBasicAuth 꺼짐이면 false 강제 | false | HTTP Basic 자격 증명도 허용(평문 — RTSPS와 함께) |
| rtsp.paths | 객체 {프로파일 토큰: 경로} | 키는 기본 스트림 `Profile_1`~`Profile_3`만. 경로 `/`로 시작, 영문·숫자·`-._~/`, 2~64자, 중복 불가, 다른 토큰의 `/<token>`과 겹치면 안 됨 | `{}` | 스트림별 RTSP 주소(예 `"Profile_1": "/live/main"`). 없으면 `/<토큰>` |

#### 8.1.6 device.loginSecurity

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| loginSecurity.autoLogout | bool | true/false | false | 입력 없으면 웹 자동 로그아웃 |
| loginSecurity.autoLogoutMin | 정수 | 5~1440 (분) | 10 | 자동 로그아웃 시간 |
| loginSecurity.autoLogoutExceptLive | bool | true/false | false | 라이브 화면에서는 자동 로그아웃 안 함 |
| loginSecurity.lockout | bool | true/false | false | 연속 로그인 실패 시 계정 잠금 |
| loginSecurity.maxFailures | 정수 | 5~20 | 5 | 잠금까지 연속 실패 횟수 |
| loginSecurity.lockMin | 정수 | 5~1440 (분) | 5 | 잠금 시간 |


### 8.2 media 문서

media에서 쓸 수 있는 키는 `videoEncoders`, `audio`, `osds`, `profiles` 네 개입니다. 영상 소스(회전·좌우 반전·시스템 주파수)·오디오 인코더(코덱 PCMU/PCMA)·스피커 음량·프라이버시 마스크는 OEM 기본값으로 바꿀 수 없습니다.

#### 8.2.1 media.videoEncoders[]  (배열 통째 교체 — 스트림 3개 모두, 모든 필드를 넣을 것)

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) [0] / [1] / [2] | 설명 |
|---|---|---|---|---|
| videoEncoders[i].token | 문자열 | `VideoEncoderConfig_0`~`_2` 고정 | 같은 값 | **내부값.** 프로파일이 토큰으로 참조. 빠지거나 바뀌면 스트림이 프로파일과 끊어짐 |
| videoEncoders[i].name | 문자열 | 자유 | `VideoEncoderConfig_0`~`_2` | ONVIF 구성 이름 |
| videoEncoders[i].useCount | 정수 | — | 0 | **내부값.** 시작 시 다시 계산됨 |
| videoEncoders[i].encoding | 문자열 | `H264`, `H265`, `JPEG` (모든 스트림). JPEG은 동시에 1개 스트림만 | H264 / H264 / JPEG | 코덱 |
| videoEncoders[i].resolution.width/height | 정수 | 모델 해상도 목록(아래) 중 하나 | 2592×1944 / 640×480 / 640×480 | 해상도 |
| videoEncoders[i].rateControl.frameRateLimit | 실수 | 0 초과 ~ maxFps (MK-5535·MK-5555·MK-5655 30, MK-3590·MK-2525·MK-2625·MK-2532 60). 장비의 시스템 주파수가 50Hz이면 25 / 50 (시스템 주파수는 OEM 기본값으로 정할 수 없음). 웹 선택지는 fpsList | 30 / 30 / 15 | 최대 프레임률 |
| videoEncoders[i].rateControl.bitrateLimit | 정수(kbps) | 64~16384 (모든 모델) | 6144 / 1024 / 2048 (v0.9.1 전은 1024) | 비트레이트 상한. CBR이면 목표값, VBR(CVBR)이면 상한(목표 3/4). JPEG은 펌웨어가 QP를 움직여 이 값 아래로 유지 |
| videoEncoders[i].rateControl.constantBitRate | bool | true/false | false | true: CBR, false: VBR |
| videoEncoders[i].govLength | 정수 | 1~120 (H.264/H.265만 검사, JPEG은 무시) | 30 / 30 / 15 | I 프레임 간격(GOP) |
| videoEncoders[i].profile | 문자열 | H264: `Baseline`/`Main`/`High`, H265: `Main`. **검사 없음**(H264에 다른 값이면 High로 동작) | High / High / Main | 코덱 프로파일. JPEG·H265에서는 무시 |
| videoEncoders[i].quality | 실수 | 0~10 | 5 / 5 / 7 | 화질. **JPEG에서만 동작**(높을수록 낮은 QP). H.264/H.265는 무시 |
| videoEncoders[i].guaranteedFrameRate | bool | — | false | 저장만 됨(지원 안 함) |
| videoEncoders[i].smartBackground | bool | true/false | true | 스마트 배경: 움직임이 없는 배경을 매 프레임 다시 압축하지 않음. JPEG에서는 무시. 생략하면 true (v0.9.4부터) |
| videoEncoders[i].multicast.address.type | 문자열 | `IPv4`/`IPv6` | `"IPv4"` | 멀티캐스트 주소 종류 |
| videoEncoders[i].multicast.address.address | 문자열 | 빈 값(사용 안 함) 또는 IPv4 224.0.0.0~239.255.255.255 / IPv6 ff00::/8 | `""` | RTP 멀티캐스트 그룹. **같은 값을 여러 장치에 넣으면 같은 그룹으로 송출되어 영상이 섞임** |
| videoEncoders[i].multicast.port | 정수 | 0(사용 안 함) 또는 짝수 1024~65534 | 0 | 멀티캐스트 포트 |
| videoEncoders[i].multicast.ttl | 정수 | 1~255 | 1 | 멀티캐스트 TTL |
| videoEncoders[i].multicast.autoStart | bool | true/false | false | 부팅 시 멀티캐스트 자동 송출 |

공통 제약: H.264/H.265 스트림의 화소율 합(가로×세로×fps)은 220,000,000/s 이하, JPEG 포함 시 둘의 비율 합이 100% 이하(JPEG 한도 ≈ 189.6 M화소/s). MK-8515는 260,000,000/s이고 JPEG는 더하지 않습니다. 이 제한은 웹·ONVIF에서 바꿀 때만 검사하고 OEM 파일을 올릴 때는 검사하지 않으므로, 넘지 않게 주의합니다.

**모델별 값**

| 모델 | 센서 | 해상도 목록(모든 스트림) | fps 목록 / maxFps | 기본값 [0] / [1] / [2] |
|---|---|---|---|---|
| MK-5535 | IMX335 2592×1944 | 2592×1944, 2560×1440, 2304×1296, 2048×1536, 1920×1200, 1920×1080, 1600×1200, 1280×960, 1280×720, 1024×768, 800×600, 704×576, 640×480, 640×360, 352×288, 320×240 | 30,25,20,15,10,5,1 / 30 | H264 2592×1944 30fps 6144k GOP30 / H264 640×480 30fps 1024k GOP30 / JPEG 640×480 15fps 2048k q7 |
| MK-3590 | IMX900 2048×1536 | 2048×1536, 1920×1200, 1920×1080, 1600×1200, 1280×960, 1280×720, 1024×768, 800×600, 704×576, 640×480, 640×360, 352×288, 320×240 | 60,30,25,20,15,10,5,1 / 60 (WDR 켜면 30까지) | H264 2048×1536 30fps 6144k / H264 640×480 30fps 1024k / JPEG 640×480 15fps 2048k |
| MK-2525 | SC235 1920×1080 | 1920×1080, 1280×960, 1280×720, 1024×768, 800×600, 704×576, 640×480, 640×360, 352×288, 320×240 | 60,30,25,20,15,10,5,1 / 60 (WDR 켜면 30까지) | H264 1920×1080 30fps 6144k / H264 640×480 30fps 1024k / JPEG 640×480 15fps 2048k |
| MK-2625 | SC235 1920×1080 | [0]은 MK-2525와 같음. [1]·[2]는 704×576, 640×480, 640×360, 352×288, 320×240 | 60,30,25,20,15,10,5,1 / 60 (WDR 켜면 30까지) | MK-2525와 같음 |
| MK-2532 | IMX832 1920×1080 | MK-2525와 같음 | 60,30,25,20,15,10,5,1 / 60 (WDR 켜면 30까지) | MK-2525와 같음 |
| MK-5555 | SC535 2592×1944 | MK-5535와 같음 | 30,25,20,15,10,5,1 / 30 | MK-5535와 같음 |
| MK-5655 | SC535 2592×1944 | [0]은 MK-5535와 같음. [1]·[2]는 704×576, 640×480, 640×360, 352×288, 320×240 | 30,25,20,15,10,5,1 / 30 | MK-5535와 같음 |
| MK-8515 | IMX415 3840×2160 | [0]: 3840×2160과 MK-5535의 목록. [1]·[2]: 1920×1080, 1600×1200, 1280×960, 1280×720, 1024×768, 800×600, 704×576, 640×480, 640×360, 352×288, 320×240 | 30,25,20,15,10,5,1 / 30 | H264 3840×2160 30fps 8192k / H264 640×360 30fps 1024k / JPEG 640×360 15fps 2048k |

#### 8.2.2 media.audio

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| audio.inputEnabled | bool | true/false | true | 마이크 입력 → 오디오 스트림(RTSP·녹화) |
| audio.inputGain | 정수 | 0~100 | 50 | 마이크 게인 |
| audio.outputEnabled | bool | true/false | true | 스피커(ONVIF/RTSP 백채널, 웹 대화) |

`hardware.audio`를 끈 OEM 프로파일에서는 이 값이 의미가 없습니다.

#### 8.2.3 media.osds[]  (기본값: 빈 배열 — OSD 없음)

| 키(JSON 경로) | 형식 | 범위/값 | 기본값 | 설명 |
|---|---|---|---|---|
| osds[] | 배열 | EN675 최대 8개(초과 시 OSD가 하나도 그려지지 않음) | `[]` | 영상 위 글자 |
| osds[].token | 문자열 | `OSD_1`, `OSD_2` … 서로 달라야 함 | — | **내부 식별자**(웹·ONVIF에서 수정/삭제에 사용) |
| osds[].videoSourceConfigurationToken | 문자열 | `VideoSourceConfig_0` | — | 대상 영상 소스(고정) |
| osds[].type | 문자열 | `Text`만 (Image/Extended 불가) | `Text` | OSD 종류 |
| osds[].position.type | 문자열 | `UpperLeft` / `UpperRight` / `LowerLeft` / `LowerRight` / `Custom` | `UpperLeft` | 위치. 같은 모서리 항목은 줄을 바꿔 쌓임 |
| osds[].position.pos.x / y | 실수 | -1~1 (Custom일 때만). x: -1 왼쪽~1 오른쪽, y: 1 위~-1 아래 (글자 왼쪽 위 기준) | 0 / 0 | 사용자 지정 위치 |
| osds[].textString.type | 문자열 | `Plain` / `Date` / `Time` / `DateAndTime` / `LensStatus`(전동 렌즈 모델만) | `Plain` | 표시 내용. LensStatus는 렌즈가 움직일 때만 "ZOOM IN" 등 표시 |
| osds[].textString.dateFormat | 문자열 | `yyyy-MM-dd`, `yyyy/MM/dd`, `MM/dd/yyyy`, `dd/MM/yyyy` | `yyyy-MM-dd` | 날짜 형식(Date/DateAndTime) |
| osds[].textString.timeFormat | 문자열 | `HH:mm:ss`, `hh:mm:ss tt` | `HH:mm:ss` | 시각 형식(Time/DateAndTime) |
| osds[].textString.fontSize | 정수 | 32~100 | 50 | 글자 크기(영상 짧은 변 1080줄 기준 픽셀 높이) |
| osds[].textString.fontColor | 객체 {x,y,z,colorspace} | YCbCr 0~255 (colorspace에 RGB가 들어가면 RGB로 해석) | {235,128,128} 흰색 | 글자 색. 웹 색: 흰 235/128/128, 검 16/128/128, 회 128/128/128, 노랑 210/16/146, 빨강 81/90/240, 초록 145/54/34, 파랑 41/240/110 |
| osds[].textString.fontColorSet | bool | — | true | 내부(ONVIF 클라이언트가 색을 안 준 경우 false) |
| osds[].textString.background | bool | true/false | false | 글자 배경 표시 |
| osds[].textString.backgroundColor | 객체 | YCbCr | {16,128,128} 검정 | 배경 색 |
| osds[].textString.plainText | 문자열 | 64바이트 이하 | `""` | Plain일 때 글자. **장소 이름 등 장치별 글자는 기본값에 부적합** |


#### 8.2.4 media.profiles[]  (추가된 프로파일)

'현재 설정값을 기본값으로'를 누르면 웹(설정 › 영상 › 스트림)이나 ONVIF로 추가한 프로파일이 들어갑니다. 공장 초기화한 뒤에도 그 프로파일이 남아, NVR에 맞춘 RTSP 주소(`rtsp://<IP>/<프로파일 이름>`)를 출하 때부터 쓸 수 있습니다.

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
| --- | --- | --- | --- | --- |
| profiles[] | 배열 | 기본 3개 포함 모두 8개까지 | Profile_1~3 (`fixed: true`) | **배열 통째 교체.** 기본 프로파일 3개도 함께 넣어야 함(장치 화면에서 만들면 자동으로 들어감) |
| profiles[].token | 문자열 | `Profile_4` 등, 서로 달라야 함 | — | 내부 식별자 |
| profiles[].name | 문자열 | 영문·숫자와 `- . _ ~` (RTSP 주소가 됨) | — | 프로파일 이름 |
| profiles[].fixed | bool | 추가한 프로파일은 `false` | — | 기본 프로파일 여부 |
| profiles[].configurations | 객체 | `videoSource`, `videoEncoder`, `audioSource`, `audioEncoder`, `audioOutput`, `audioDecoder`, `metadata`, `ptz`, `analytics`의 구성 토큰 | — | 프로파일이 쓰는 구성 |

- 장치에 없는 스트림(`videoEncoder`)을 쓰는 추가 프로파일은 시작할 때 지워집니다. 다른 모델용으로 만든 파일을 올려도 영상이 깨지지 않습니다.

### 8.3 imaging 문서 (모든 키)

MK-5535, MK-3590, MK-5555, MK-5655의 이미지 기본값은 같습니다. 다른 모델은 아래 항목만 다릅니다.

| 키 | MK-5535 등 | MK-2525 / MK-2625 (v0.9.4부터) | MK-2532 |
|---|---|---|---|
| colorSaturation | 180 | 140 | 128 |
| ext.awbGainR / awbGainG / awbGainB | 180 | 180 | 128 |
| noiseReduction.level / ext.nr3d | 0.04 / 10 | 0.196 / 50 | 0.04 / 10 |
| ext.shpBigEdge / shpSmallEdge | 64 / 200 | 24 / 100 | 64 / 200 |
| ext.agcTarget | -1 (60) | 50 | -1 (60) |
| ext.redChroma / greenHue | 125 / 128 | 110 / 118 | 128 / 128 |
| 나머지 색별 색상·채도 | 아래 표 | 아래 표와 같음 | 모두 128 |

모든 모델이 IR 컷, 조도 센서(ADC) 주야 입력, DC 조리개, 전동 줌/포커스, 저조도 구간(8.3.5) 기능이 있고, MK-5655를 뺀 모든 모델에 WDR이 있습니다. 대부분의 값은 영상 처리(ISP) 파라미터로 바로 쓰입니다. 괄호 안의 영문 약어는 ISP 파라미터 이름입니다.

#### 8.3.1 imaging 기본 항목

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| brightness | 실수(정수로 사용) | 0~255 | 100 | 밝기(EBTD) |
| contrast | 실수 | 0~255 | 64 | 대비(CNTL, WDR 켜짐 시 WCNT) |
| colorSaturation | 실수 | 0~255 | 180 | ONVIF 채도 값. v0.9.6부터 영상에는 쓰지 않음(색의 진하기는 `ext.awbGainR`·`awbGainG`·`awbGainB`). `ext.awbGain*`이 -1이면 시작할 때 이 값이 채워짐 |
| sharpness | 실수 | 0~255 | 128 | 선명도(SPLV) |
| irCutFilter | 문자열 | `ON`(주간·컬러), `OFF`(야간·흑백), `AUTO` | `"AUTO"` | 주야 전환. IR 컷 없는 모델은 ON만 |
| irCutFilterAutoAdjustment.responseTime | 문자열 | `PT<n>S`, n 0~30 (초 단위 형식만 정확히 해석) | `"PT5S"` | 주야 전환 지연(TNDL) |
| irCutFilterAutoAdjustment.boundaryType | 문자열 | `Common`/`ToOn`/`ToOff` | `"Common"` | 저장만 됨(ONVIF 표시용, 동작 영향 없음) |
| irCutFilterAutoAdjustment.boundaryOffset | 실수 | -1~1 | 0 | 저장만 됨(동작 영향 없음). 실제 전환 기준은 ext.dnThreshold/dnMargin |
| backlightCompensation.mode | 문자열 | `OFF`/`ON` | `"OFF"` | 역광 보정: ON이면 AE 측광 창을 화면 중앙 20%로 |
| backlightCompensation.level | 실수 | — | 0 | 사용 안 함 |
| wideDynamicRange.mode | 문자열 | `OFF`/`ON` (모델이 WDR 지원 시. MK-5655는 `OFF`만) | `"OFF"` | WDR(WDON). MK-3590·MK-2525·MK-2625·MK-2532는 켜면 30fps까지. 켜면 저조도 밝기 목표(8.3.5)는 쓰지 않음 |
| wideDynamicRange.level | 실수 | 0~100 → 0~33: LOW, 34~67: MIDDLE, 68~100: HIGH | 50 | WDR 강도(WWTL) |
| whiteBalance.mode | 문자열 | `AUTO`/`MANUAL` | `"AUTO"` | 화이트 밸런스(WBMD) |
| whiteBalance.crGain | 실수 | 0~255 (검사 없음, 잘라서 사용) | 0 | MANUAL일 때 R 게인(WBMR) |
| whiteBalance.cbGain | 실수 | 0~255 (검사 없음) | 0 | MANUAL일 때 B 게인(WBMB) |
| defogging.mode | 문자열 | `OFF`/`ON`/`AUTO` (검사 없음: OFF가 아닌 값은 켜짐, AUTO가 아니면 수동) | `"OFF"` | 안개 보정(DFON/DFMD) |
| defogging.level | 실수 | 0~1 (0→약, 0.5→중, 1→강). 웹 0/0.5/1 | 0 | 안개 보정 강도 |
| noiseReduction.level | 실수 | 0~1 | 0.04 | ONVIF 노이즈 감소 단계. ext.nr3d가 정해져 있으면 ext.nr3d/255로 따라감; ext.nr3d/nr2d가 -1일 때만 이 값에서 만듦(3D=level×255, 2D=25×level²) |

#### 8.3.2 imaging.exposure

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| exposure.mode | 문자열 | `AUTO`/`MANUAL` | `"AUTO"` | 노출 방식 |
| exposure.priority | 문자열 | `LowNoise`/`FrameRate` | `"LowNoise"` | 저장만 됨(ONVIF 표시, 동작 영향 없음) |
| exposure.minExposureTime | 실수(µs) | min ≤ max만 검사. 가장 가까운 단계로 맞춤: 33333(1/30), 16667, 8333, 4000, 2000, 1000, 500, 250, 125, 66.7, 33.3(1/30000) | 33.3 | AUTO의 가장 빠른 셔터(ESHN) |
| exposure.maxExposureTime | 실수(µs) | 위와 같은 단계 | 33333 | AUTO의 가장 느린 셔터(ESHM) |
| exposure.minGain | 실수 | 0~255 | 0 | 검사만 됨, EN675에서는 사용 안 함 |
| exposure.maxGain | 실수 | 0~255 (AGC 코드) | 255 (v0.9.1 전은 100) | AUTO의 최대 게인(EAGC) |
| exposure.exposureTime | 실수(µs) | 위 셔터 단계. 약 47 ms 이상은 2~64 프레임 장노출(최대 약 2.1 s). 웹은 1/30~1/30000만 제공 | 33333 | MANUAL 셔터(ESHP) |
| exposure.gain | 실수 | 0~255 | 0 | MANUAL 게인(EAGC) |
| exposure.minIris / maxIris / iris | 실수(dB) | 검사 없음 | -20 / 0 / 0 (DC 조리개 모델) | EN675에서는 동작 영향 없음(DC 조리개는 ext.dcIris로 제어) |

#### 8.3.3 imaging.focus

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| focus.autoFocusMode | 문자열 | `AUTO`/`MANUAL` | `"MANUAL"` | ONVIF 포커스 방식. 렌즈 모델에서는 ext.focusMode와 연동(AUTO=2, MANUAL=0/1)하며, 시작 시 ext.focusMode가 우선 |
| focus.defaultSpeed | 실수 | 0~1 | 1.0 | AF 속도(= ext.afSpeed/255). ext.afSpeed가 정해지면 그 값을 따름 |
| focus.nearLimit / farLimit | 실수 | — | 0 / 0 | 저장만 됨(ONVIF 값, 동작 영향 없음) |
| focus.afMode | 문자열 | — | `"OnceAfterMove"` | 저장만 됨(동작 영향 없음) |

#### 8.3.4 imaging.ext (제조사 확장 — 비디오 코어 파라미터)

정수 항목의 **-1은 "설정 안 함"**입니다. 시작할 때 영상 처리부가 쓰고 있는 값(대개 펌웨어 기본값)을 그대로 둡니다. 표의 '코드 기본'은 그때의 값입니다. 범위 밖 값은 웹·ONVIF에서 거부되고, 시작할 때는 범위 안으로 잘립니다.

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 코드 기본(-1일 때) | 설명 (ISP 파라미터) |
|---|---|---|---|---|---|
| ext.agcTarget | 정수 | 0~100 (%), -1 | -1 | 60 | 저조도 밝기: 게인이 올라갈 때의 밝기 목표, 평소 대비 % (EBTN). 웹 저조도 탭 |
| ext.antiSat | 정수 | 0/1, -1 | 0 | 1 | 점광원 포화 억제(ESON) |
| ext.antiSatLevel | 정수 | 0~20, -1 | 10 | 10 | 포화 억제 강도(ESWT) |
| ext.antiFlicker | bool | true/false | false | — | AUTO 노출에서 플리커 방지 셔터(ESHT 2) |
| ext.slowShutter | 정수 | 0=끔, 1=x2, 2=x4, 3=x8, -1 | 0 | 0 | 저속 셔터(DSS, EDSS) |
| ext.deblur | 정수 | 0=보통, 1=디블러, -1 | -1 | 0 | 1이면 AUTO 노출에서 1/250보다 느려지기 전에 게인부터 올림 |
| ext.dcIris | 정수 | 0=ELC(조리개 개방), 1=ALC(조리개 제어), -1 | 0 | 0 | DC 조리개 렌즈 제어(EION, AUTO 노출에서만) |
| ext.wdrMode | 정수 | 0=FRAME WDR, 1=LINE HDR, -1 | 0 | 0 | WDR 방식(WMOD). 1은 라인 HDR을 지원하는 센서(MK-2532)에서만 받고, 다른 모델은 거부. 바뀌면 바로 적용 |
| ext.wdrLine | 정수 | 0=2프레임, 1=3프레임, -1 | -1 | 0 | LINE HDR 프레임 수(WLMD). 바뀌면 바로 적용 |
| ext.wdrDarkTarget | 정수 | 0~511, -1 | -1 | 256 | WDR 어두운 영역 AE 목표(WBTL) |
| ext.wdrBrightTarget | 정수 | 0~511, -1 | -1 | 256 | WDR 밝은 영역 AE 목표(WBTS) |
| ext.wdrMidTarget | 정수 | 0~255, -1 | -1 | 90 | WDR 중간 영역 AE 목표(WBTM) |
| ext.wdrNightDark | 정수 | 0~100 (%), -1 | -1 | 56 | 야간 어두운 영역 목표(주간 대비 %, WBTN) |
| ext.wdrBrightness | 정수 | 0~255, -1 | -1 | 64 | WDR 전체 밝기(WBTD) |
| ext.wdrGamma | 정수 | 0~6 = 0.45~0.75(0.05 단위), 7=적응(주/야), 8=기본, -1 | -1 | 2 | WDR 감마(WGMM) |
| ext.wdrGammaDay | 정수 | 0~6, -1 | -1 | 6 | 적응 감마의 주간 값(WGMD) |
| ext.wdrGammaNight | 정수 | 0~6, -1 | -1 | 3 | 적응 감마의 야간 값(WGMN) |
| ext.wdrAgcMode | 정수 | 0=전체 채널, 1=장노출 채널만, -1 | -1 | 1 | WDR AGC 오프셋 적용 대상(WAOM) |
| ext.wdrAgcOffset | 정수 | 0~255 (0.1 dB), -1 | -1 | 150 | WDR AGC 오프셋(WAOF) |
| ext.hlc | 정수 | 0/1, -1 | -1 | 0 | 강한 빛 마스크(HLC, BLHO) |
| ext.hlcLevel | 정수 | 0~20, -1 | -1 | 18 | HLC 기준(BLHT) |
| ext.hlcColor | 정수 | 0~8 = 흰·노랑·청록·초록·자홍·빨강·파랑·검정·사용자, -1 | -1 | 7 | HLC 마스크 색(BLHC) |
| ext.awbExtended | bool | true/false | false | — | AUTO 화이트 밸런스 확장 범위(WBMD 1) |
| ext.awbGainR / awbGainG / awbGainB | 정수 | 0~255 (128 = ×1), -1 | 180 | colorSaturation 값 | AUTO 화이트 밸런스의 R·G·B 게인(WBSR / WBSG / WBSB). 셋을 함께 올리면 전체 색이 진해짐. v0.9.6부터 |
| ext.awbManualTemp | 정수 | 0=3000K, 1=5000K, 2=8000K, -1 | -1 | 1 | MANUAL 화이트 밸런스 기준 색온도(WBMT) |
| ext.yellowHue | 정수 | 0~255, -1 | 130 | 128 | 노랑 색상(빨강↔초록, HYRG) |
| ext.yellowChroma | 정수 | 0~255, -1 | 112 | 128 | 노랑 채도(HYCH) |
| ext.redHue | 정수 | 0~255, -1 | 128 | 128 | 빨강 색상(노랑↔파랑, HRYB) |
| ext.redChroma | 정수 | 0~255, -1 | 125 | 128 | 빨강 채도(HRCH) |
| ext.blueHue | 정수 | 0~255, -1 | 120 | 128 | 파랑 색상(초록↔빨강, HBGR) |
| ext.blueChroma | 정수 | 0~255, -1 | 130 | 128 | 파랑 채도(HBCH) |
| ext.greenHue | 정수 | 0~255, -1 | 128 | 128 | 초록 색상(파랑↔노랑, HGBY) |
| ext.greenChroma | 정수 | 0~255, -1 | 128 | 128 | 초록 채도(HGCH) |
| ext.highlightSuppression | 정수 | 0/1, -1 | -1 | 1 | 밝은 부분 색 억제(CSHO) |
| ext.highlightSupLevel | 정수 | 0~255, -1 | -1 | 100 | 밝은 부분 색 억제 임계값(CSHT). v0.9.2부터 |
| ext.edgeSuppression | 정수 | 0~40, -1 | -1 | 20 (v0.9.4 전은 2) | 경계 색 억제, WDR 꺼짐(CSEN). v0.9.2부터 |
| ext.edgeSuppressionWdr | 정수 | 0~40, -1 | -1 | 20 | 경계 색 억제, WDR 켜짐(CSEW). v0.9.2부터 |
| ext.lowlightSuppression | 정수 | 0/1, -1 | -1 | 1 | 저조도 색 억제(CSLO). 웹 저조도 탭 |
| ext.shpEdgeBoost | 정수 | 0~255, -1 | 8 | 0 | 윤곽 강조(SPEB) |
| ext.shpEdgeLimit | 정수 | 0~255, -1 | 0 | 16 | 윤곽 강조 문턱값(SPEL). 이보다 작은 밝기 변화는 강조하지 않음(게인이 높으면 최소 16) |
| ext.shpBigEdge | 정수 | 0~255, -1 | 64 | 32 | 큰 윤곽 선명도(SPBE) |
| ext.shpSmallEdge | 정수 | 0~255, -1 | 200 | 128 | 작은 윤곽 선명도(SPSE) |
| ext.nr3d | 정수 | 0~255, -1 | 10 | 51 | 3D 노이즈 감소(DN3L). noiseReduction.level과 연동 |
| ext.nr2d | 정수 | 0~255 (코드), -1 | 2 | 1 | 2D 노이즈 감소(DN2D). 웹 슬라이더 0~255 |
| ext.nr2dEdge | 정수 | 0~4, -1 | 0 | 0 | 2D NR 윤곽 단계(DN2E) |
| ext.gamma | 정수 | 0~6 = 0.45~0.75(0.05 단위), 7=적응(주/야), -1 | 1 (0.50) | 2 | 감마(GMML). MK 시리즈는 0~2에서 모델 전용 감마 곡선을 씀 |
| ext.gammaDay | 정수 | 0~6, -1 | -1 | 2 | 적응형 감마(7)의 주간 값(GMMD). v0.9.2부터 |
| ext.gammaNight | 정수 | 0~6, -1 | -1 | 2 | 적응형 감마(7)의 야간 값(GMMN). v0.9.2부터 |
| ext.ace | 정수 | 0=끔, 1=약, 2=중, 3=강, -1 | 0 | 2 | 적응 대비(ACE, ACLV) |
| ext.aceStrength | 정수 | 0~255, -1 | -1 | 50 | ACE 강도(ACWT). v0.9.2부터 |
| ext.aceBrightness | 정수 | 0~64, -1 | -1 | 40 | ACE·디포그 밝기(ACBT). v0.9.2부터 |
| ext.dnThreshold | 정수 | 0~20, -1 | -1 | 7 | 자동 주야 전환 기준(AGC, TNAT) |
| ext.dnMargin | 정수 | 0~20, -1 | -1 | 12 | 자동 주야 전환 여유(TNAM) |
| ext.dnExtern | bool | true/false (모델 hardware.dayNightExtern 필요 — 모든 모델 있음) | false | — | irCutFilter AUTO를 조도 센서(ADC) 값으로 판단(TNMD 3). 웹의 '자동 (ADC)' |
| ext.dnSchedule | bool | true/false | false | — | irCutFilter AUTO를 요일별 시각으로 판단. dnExtern보다 우선. 웹의 '스케줄'. v0.9.8-aa9c657부터 |
| ext.dnDays | 배열 7개 | `{"day": "HH:MM", "night": "HH:MM"}`, 일요일부터 | 모두 06:00 / 18:00 | — | 요일별 주간·야간 시작 시각(장치 현지 시각). 한 요일의 두 시각은 달라야 함. v0.9.8-aa9c657부터 |
| ext.dnAdcThreshold | 정수 | 0~255, -1 | -1 | 85 | 조도 센서 전환 임계값(ADC / 4). 임계값 ± 마진에서 전환(TNNT / TNDT). v0.9.8부터 |
| ext.dnAdcMargin | 정수 | 1~127, -1 | -1 | 25 | 조도 센서 전환 마진. v0.9.8부터 |
| ext.dnAdcPolarity | 정수 | 0=낮은 값이 주간, 1=높은 값이 주간, -1 | -1 | 1 | 조도 센서 극성. v0.9.8부터 |
| ext.irLed | 정수 | 0=항상 끔, 1=항상 켬, 2=자동(야간 모드이거나 조도 센서·스케줄로 판단한 야간에 켬), -1 | -1 | 2 | IR LED 모드(TNLO / IRSW). v0.9.7까지는 1이 '야간에 켬'이고 기본값은 0 |
| ext.irLedReverse | 정수 | 0/1, -1 | -1 | 1 | IR LED 출력 반전(IRSW) |
| ext.irLedPower | 정수 | 0~255, -1 | -1 | 255 | IR LED 밝기(TNLP) |
| ext.irLedSat | 정수 | 0~255, -1 | -1 | 5 | IR LED 켜짐 시 채도(TNLS) |
| ext.focusMode | 정수 | 0=수동, 1=줌 추적, 2=줌 추적+AF(ONVIF AUTO), -1 | -1 | 렌즈 값 | 렌즈 제어기 MF19. -1이면 시작 시 렌즈에서 읽음 |
| ext.afSpeed | 정수 | 0~255, -1 | -1 | 렌즈 값 | AF 이동 속도(MF25). -1이면 렌즈에서 읽음 |
| ext.lensLock | bool | true/false | false | — | 줌/포커스 잠금(웹·ONVIF 이동 거부). **true를 기본값에 넣으면 모든 장치의 렌즈가 잠긴 채 출고됨** |

#### 8.3.5 imaging.ext 저조도 구간 (v0.9.2부터)

어두워져 자동 노출의 게인이 올라가면 영상 처리부가 게인에 따라 선명도·DNR·ACE·디포그와 채도·밝기 목표를 바꿉니다. 아래 키는 그 구간과 구간별 값입니다(웹 **영상 조정 › 저조도** 탭). 구간은 센서 최대 게인 대비 %입니다. 모델 프로파일에 값이 들어 있어 기본값이 -1이 아닙니다. 효과와 조정 방법은 [화질 튜닝 가이드](../tuning/)를 보십시오.

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 (ISP 파라미터) |
|---|---|---|---|---|
| ext.shpAgcLow / shpAgcMid / shpAgcHigh | 정수 | 0~99 (%), -1 | 30 / 60 / 80 | 저조도 구간의 시작·중간·최대 지점(SPAL / SPAM / SPAH). 시작 ≤ 중간 ≤ 최대 |
| ext.shpBigMid / shpBigHigh | 정수 | 0~255 (%), -1 | 80 / 60 | 중간·최대 지점의 큰 엣지 선명도, ext.shpBigEdge 대비 %(SPBM / SPBH) |
| ext.shpSmallMid / shpSmallHigh | 정수 | 0~255 (%), -1 | 20 / 10 | 중간·최대 지점의 작은 엣지 선명도, ext.shpSmallEdge 대비 %(SPSM / SPSH) |
| ext.nr3dNight | 정수 | 0~255, -1 | 200 | 저조도 3D DNR(DN3N). 구간을 지나며 ext.nr3d에서 이 값으로 바뀜 |
| ext.nr2dNight | 정수 | 0~255, -1 | 96 | 저조도 2D DNR(DN2N). 중간 지점부터 ext.nr2d에서 이 값으로 올라감 |
| ext.nrAgcLink | 정수 | 0/1, -1 | 1 | 게인 연동 3D DNR(DN3I): 3D DNR 강도도 게인에 따라 단계적으로 올림 |
| ext.lowAgcStart / lowAgcMid / lowAgcMax | 정수 | 0~100 (%), -1 | 40 / 70 / 90 | 채도·밝기 구간의 시작·중간·최대 지점(WBDA / WBDB / WBDC) |
| ext.lowSatMid / lowSatMax | 정수 | 0~255 (256 = 100 %), -1 | 179 / 77 | 중간·최대 지점의 채도(WBDV / WBDW) |
| ext.lowBrtMid / lowBrtMax | 정수 | 0~255 (128 = ×1), -1 | 128 / 64 | 중간·최대 지점의 밝기 목표 배율(EBMD / EBMX) |

- 예전 OEM 파일에 `colorSaturation`만 있고 `ext.awbGain*`이 없으면, 모델 기본값의 `awbGain*`이 쓰여 `colorSaturation`은 영상에 나타나지 않습니다. 색의 진하기를 바꾼 파일은 `ext.awbGainR`·`awbGainG`·`awbGainB`에 같은 값을 넣어 다시 만드십시오.
- 저조도 밝기(ext.agcTarget)와 저조도 색 억제(ext.lowlightSuppression)는 8.3.4에 있습니다.
- v0.9.1까지 있던 `ext.lowlight`(컬러 저조도 보정)는 없어졌습니다. 예전 OEM 파일에 들어 있어도 쓰이지 않습니다.

### 8.4 analytics 문서 (모든 키) — 셀 움직임 감지

구조: `configurations[0]` 하나(토큰 `VideoAnalytics_0`) 안에 모듈 `tt:CellMotionEngine` 하나, 규칙 `tt:CellMotionDetector` 하나. 배열은 통째로 교체되므로 바꿀 때는 전체 구조를 넣어야 합니다. 값의 범위는 검사하지 않습니다.

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| configurations[0].token | 문자열 | `VideoAnalytics_0` | 같음 | **내부값.** 미디어 프로파일·이벤트가 이 토큰으로 참조 |
| configurations[0].name | 문자열 | 자유 | `"VideoAnalytics"` | ONVIF 구성 이름 |
| configurations[0].useCount | 정수 | — | 0 | **내부값**(사용 안 함) |
| …analyticsModules[0].name | 문자열 | 자유 | `"MyCellMotionModule"` | 모듈 이름 |
| …analyticsModules[0].type | 문자열 | `tt:CellMotionEngine`만 인식 | 같음 | 모듈 종류. 다르면 감도가 기본 70으로 |
| …analyticsModules[0].parameters.simpleItem `Sensitivity` | 문자열(정수) | 0~100 (장치에서 0~100으로 자름). 웹 0~100 | `"70"` | 감도. 100→블록 임계 3, 50→13, 0→60 (ITST, 32×32 블록 비교) |
| …analyticsModules[0].parameters.elementItem `Layout` (CellLayout Columns/Rows) | 객체 | EN675 22×18 고정 | Columns 22, Rows 18 | **내부/표시용.** 실제 셀 격자는 하드웨어가 정함(값을 바꿔도 격자 안 바뀜) |
| …rules[0].name | 문자열 | 자유 | `"MyMotionDetectorRule"` | 규칙 이름(이벤트 Rule 항목에 실림) |
| …rules[0].type | 문자열 | `tt:CellMotionDetector`만 인식 | 같음 | 규칙 종류 |
| …rules[0] simpleItem `MinCount` | 문자열(정수) | 1~396 (웹). 검사 없음 | `"5"` | 동시에 움직인 활성 셀이 이 수 이상이면 움직임 |
| …rules[0] simpleItem `AlarmOnDelay` | 문자열 | ms 정수 또는 xs:duration(`PT…`). 웹 0~10000 ms | `"100"` | 움직임 상태가 이만큼 계속되면 알람 켬 |
| …rules[0] simpleItem `AlarmOffDelay` | 문자열 | 위와 같음. 웹 0~60000 ms | `"3000"` | 움직임이 없어진 뒤 이만큼 지나면 알람 끔 |
| …rules[0] simpleItem `ActiveCells` | 문자열(base64) | 아래 설명. 해독 실패 시 **analytics 서비스 시작 실패** | `"0P8A8A=="` (396셀 전부 감지) | 감지 영역 마스크 |

**ActiveCells 형식**: ONVIF tt:CellMotionDetector 표준. 셀 22열×18행 = 396개를 왼쪽 위부터 행 단위로(왼→오, 위→아래) 1비트씩(1=감지, 0=제외, 바이트의 MSB가 먼저) 나열한 비트맵을 PackBits로 압축한 뒤 base64로 인코딩한 문자열입니다. `0P8A8A==` = 바이트 D0 FF 00 F0 = "0xFF를 49번 반복(392셀) + 리터럴 1바이트 0xF0(4셀)" = 전체 396셀 활성. 사람이 직접 쓰기 어려우므로 웹 움직임 감지 화면에서 영역을 그린 뒤 '현재 설정값을 기본값으로'로 가져오는 것이 안전합니다. 촬영 장면에 맞춘 값이므로 장치마다 설치 위치가 다르면 기본값으로 알맞지 않습니다.


### 8.5 recording 문서 (모든 키)

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| enabled | bool | true/false | false | 녹화 사용(SD 카드) |
| mode | 문자열 | `Always`(연속) / `Schedule`(일정 연속) / `Event`(이벤트) | `"Event"` | 녹화 방식 |
| sourceProfile | 문자열 | `Profile_1`~`Profile_3` (기본 스트림만) | `"Profile_1"` | 녹화할 스트림(스트림 1~3) |
| triggerFilter | 문자열 | 토픽을 `\|`로 구분. 예: `tns1:RuleEngine/CellMotionDetector/Motion`, `tns1:Device/Trigger/DigitalInput`, `tns1:RuleEngine/FieldDetector/ObjectsInside`, `tns1:RuleEngine/LoiteringDetector/ObjectIsLoitering`, `tns1:RuleEngine/LineDetector/Crossed`, `tns1:RuleEngine/ObjectAppearing`, `tns1:RuleEngine/ObjectsMissing`, `tns1:RuleEngine/mk:ObjectDetector/ObjectDetected`, `tns1:RuleEngine/AudioDetector/Class`(비명 감지). 검사 없음(빈 값 = 트리거 없음) | `"tns1:RuleEngine/CellMotionDetector/Motion\|tns1:Device/Trigger/DigitalInput"` | Event 모드의 녹화 트리거 |
| postEventSec | 정수 | 0~600 (초) | 10 | 이벤트 끝난 뒤 계속 녹화하는 시간 |
| schedule | 문자열 | 빈 값(매시간) 또는 `0`/`1` 168자: 일요일 0시부터 1시간 단위(일·월·…·토 × 24), 장치 현지 시각 | `""` | Schedule 모드의 녹화 시간표 |
| segmentSec | 정수 | 30~3600 (초) | 300 | 녹화 파일 길이 |
| overwrite | bool | true/false | true | 가득 차면 가장 오래된 녹화 삭제 |
| storagePath | 문자열 | `/`로 시작하는 경로 | `"/mnt/sd"` | **내부값 — 바꾸지 말 것.** SD 카드 마운트 위치이며 웹에서는 읽기 전용. 시작 시 고정 |
| recordAudio | bool | true/false | true | 스트림에 오디오가 있으면 함께 녹화 |

`hardware.recording`이 꺼져 있으면(1.3) 이 값이 의미가 없습니다.


### 8.6 ai 문서 (모든 키) — AI 객체 감지

MK-2625·MK-5655는 AI 객체 감지가 없어 이 문서를 쓰지 않습니다.

좌표는 영상 크기에 대한 비율(0~1, 왼쪽 위가 0, y는 아래로)입니다. 배열(`classes`, `regions`, `lines`, `exclusions`)은 통째로 바뀝니다.

| 키(JSON 경로) | 형식 | 범위/값 | 기본값(MK-5535) | 설명 |
|---|---|---|---|---|
| enabled | bool | true/false | false | AI 객체 감지 사용 |
| model | 문자열 | 장비의 모델 이름 | `"OBJECTS"` | 감지 모델 |
| fps | 정수 | 5~15 | 10 | 분석 프레임레이트 |
| speed | 정수 | 1~7 | 7 | NPU 속도(높을수록 빠르고 전력을 더 씀) |
| minObjectWidth / minObjectHeight | 정수 | 0 또는 32~영상의 절반 (픽셀) | 0 | 최소 객체 크기. 0이면 1920×1080 기준 64×64를 해상도에 맞춘 값 |
| maxObjectWidth / maxObjectHeight | 정수 | 위와 같음 | 0 | 최대 객체 크기. 0이면 1920×1080 기준 512×512를 해상도에 맞춘 값 |
| classes[].label | 문자열 | 모델 라벨(예 `PERSON`) | 모델의 모든 라벨 | 객체 종류 |
| classes[].enabled / threshold / color | bool / 정수 / 문자열 | — / 10~90 (%) / `#rrggbb` 또는 빈 값 | true / 50 / 종류별 기본 색 | 종류 사용, 최소 신뢰도, 표시 색 |
| regions[] (최대 4) | 객체 | `name`, `enabled`, `polygon`(점 3~8개), `classes`(빈 값 = 켠 모든 종류), `intrusion`, `appearance`, `disappearance`, `loitering`, `loiteringSec`(5~600), `intrusionMotion`·`appearanceMotion`·`disappearanceMotion`·`loiteringMotion`(모션 감지 연동) | `[]` | 영역 규칙 |
| lines[] (최대 4) | 객체 | `name`, `enabled`, `a`·`b`(점), `classes`, `entering`, `exiting`, `enteringMotion`·`exitingMotion` | `[]` | 선 규칙 |
| exclusions[] (최대 4) | 객체 | `name`, `enabled`, `polygon` | `[]` | 제외 영역 |
| snapshots.enabled / bestShot / ruleEvents | bool | true/false | false / true / true | 객체 스냅샷, 베스트샷, 규칙 이벤트 스냅샷 |
| snapshots.stream | 문자열 | 비디오 인코더 구성 토큰, 빈 값 = 첫 스트림 | `""` | 스냅샷을 잘라 낼 스트림 |
| videoBoxes.enabled | bool | true/false | false | 영상에 객체 박스 표시 |
| videoBoxes.shape | 문자열 | `outline` / `fill` | `"outline"` | 테두리 / 채움(객체 가림) |
| videoBoxes.color | 문자열 | `#rrggbb` 또는 빈 값(종류별 색) | `""` | 박스 색 |
| videoBoxes.opacity | 정수 | 100 / 50 / 25 | 100 | 채움 불투명도 |
| onvifModuleName / onvifModuleListed | 문자열 / bool | — | `"ObjectDetection"` / true | **내부값.** ONVIF 분석 모듈 이름과 목록 표시 |

- 영역·선은 설치 장면에 맞춘 값이므로 장비마다 설치 위치가 다르면 기본값으로 알맞지 않습니다(8.7).

### 8.7 장비마다 달라야 하는 값 (주의)

'현재 설정값을 기본값으로'를 쓰면 이 장비의 값이 그대로 들어갑니다. 아래 항목은 같은 파일을 받는 모든 장비에 같은 값이 들어가 문제가 될 수 있으니, OEM 창의 목록에서 체크를 풀거나 시험 장비를 기본 상태로 둔 뒤 만듭니다.

| 키 | 문제 |
|---|---|
| device.networkInterface.ipv4.dhcp=false + ipv4.manual | 공장 초기화한 모든 장치가 같은 고정 IP로 올라와 IP 충돌. 공장 초기화가 "접속 복구" 수단이 아니게 됨 |
| device.networkInterface.ipv6.manual | 같은 IPv6 주소 충돌 |
| device.gateway / device.dns.dnsManual / dns.fromDHCP=false | 현장 네트워크 전용 값. 다른 현장에서는 통신 불가 |
| device.networkInterface.mtu / token | 범위 밖이거나 token이 바뀌면 시작 시 네트워크 적용 전체가 실패 |
| device.hostname.name | 바꿔 넣으면 모든 장치가 같은 호스트명. mDNS는 충돌 시 `<이름>-<MAC 끝 6자리>`로 피하지만 DHCP/리눅스 호스트명은 그대로 겹침. (기본값 자체도 모델 id로 모든 장치 동일하지만, mDNS에서는 처음부터 MAC 끝 6자리를 붙임) |
| device.ntp.ntpManual | 사내 NTP 주소 등 현장 값 |
| device.protocols 포트 | 장치별은 아니지만 배열 통째 교체 — 하나라도 빠지면 해당 서비스 포트 정보가 없어짐 |
| device.onvif.requireAuth=false, rtsp.requireAuth=false | 모든 장치가 인증 없이 출고 |
| media.videoEncoders[].multicast.address/port | 모든 장치가 같은 멀티캐스트 그룹으로 송출 → 영상 혼선 |
| media.osds[].textString.plainText | 설치 장소 이름 등 장치별 문구 |
| imaging.ext.lensLock=true | 모든 장치 렌즈 잠김 |
| imaging.ext.focusMode / afSpeed, focus.* | 렌즈 모듈별 값(-1이면 렌즈에서 읽음). 다른 렌즈 모듈 장치에 복사 부적합 |
| imaging.whiteBalance MANUAL + crGain/cbGain, exposure MANUAL | 특정 장면(조명)에 맞춘 값 |
| analytics …ActiveCells | 장면별 감지 영역 |
| ai.regions / lines / exclusions | 장면별 규칙·제외 영역 |
| recording.storagePath | 바꾸면 SD 녹화가 동작하지 않음 |

- 시험 장비에서 시험용으로 바꿔 둔 값(녹화 켜짐, 수동 노출·화이트 밸런스, 렌즈 잠금 등)도 그대로 들어갑니다. 파일을 만들기 전에 확인합니다.
- 이미지 설정을 웹에서 한 번이라도 저장한 장비는 `imaging.ext`의 -1(설정 안 함) 항목이 그때의 실제 값으로 채워집니다. 그래서 `imaging.ext` 전체가 '다른 설정'으로 나옵니다. 같은 모델·같은 렌즈 모듈이면 대개 문제없지만, 이후 펌웨어의 모델 튜닝 변경(저조도 구간 기본값 등)을 따라가지 않습니다.
- 모든 값은 OEM 파일을 올릴 때 **형식만** 검사합니다. 해상도 목록에 없는 값, 인코더 용량 초과, OSD 9개 이상, 잘못된 `ActiveCells` 같은 범위 오류는 공장 초기화한 뒤에야 영상·OSD·모션 감지 오류로 나타납니다. 손으로 고친 파일은 반드시 시험 장비에서 공장 초기화까지 해 보고 배포합니다.

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.15 | 최초 작성 |
| v1.01 | 2026.12.17 | 펌웨어 v0.8.0 반영: 모델 기본 OEM 프로파일(녹화·초기 비밀번호 변경 강제 꺼짐), 설정 기본값에 `ai` 문서(8.6) 추가, 로그인 보안 기본값 꺼짐, OEM 창의 '표시 중' 안내와 적용 불러오기 버튼 상태, 녹화 트리거에 비명 감지 |
| v1.02 | 2026.12.17 | 펌웨어 v0.9.0 반영: 정보 항목을 제품명(`information.productName`)·하드웨어 모델명(`information.hardwareModel`)으로 바꿈(모델명은 두 값으로 만들어짐, `information.model`은 쓰지 않음), OEM 창은 제품 모델명 더블클릭, PC로 저장 파일 이름, 설정 기본값에 추가된 프로파일 `media.profiles`(8.2.4) |
| v1.03 | 2026.12.17 | 펌웨어 v0.9.1 반영: 장치 이름 기본값 `information.deviceName`, 모델 기본 OEM 프로파일의 녹화 켬(1.3), MK-2532·MK-5555, 스트림 3 비트레이트 기본값 2048, 최대 게인 기본값 255, `ext.wdrMode` 라인 HDR(MK-2532), 시스템 주파수 50Hz의 프레임률 상한 |
| v1.04 | 2026.12.18 | 펌웨어 v0.9.2 반영: `imaging.ext`에 `gammaDay`·`gammaNight`·`aceStrength`·`aceBrightness`·`highlightSupLevel`·`edgeSuppression`·`edgeSuppressionWdr` 추가, 8.3.5를 저조도 구간 항목으로 바꿈(`ext.lowlight` 삭제). 개정 이력을 문서 끝으로 옮김 |
| v1.05 | 2026.12.18 | 대상 표기를 'MK 시리즈 IP 카메라'로 통합, 모델명은 모델 구분이 필요한 곳(모델별 사양·기본값·예시)에만 남김 |
| v1.06 | 2026.12.19 | 출시 예정 모델 MK-2625·MK-5655(EN675E2) 추가: 기본 OEM 프로파일, 모델별 영상 값(스트림 2·3 704×576 이하), AI 없음(8.6) |
| v1.07 | 2026.12.19 | MK-5655는 WDR 없음(`wideDynamicRange.mode`는 `OFF`만) |
| v1.08 | 2026.12.22 | 펌웨어 v0.9.7 이후(c4040f1) 반영: 제품명 기본값 `MK-E-CAM_V100`, 모델별로 다른 이미지 기본값 표(8.3), `ext.awbGainR`·`awbGainG`·`awbGainB` 추가와 `colorSaturation`의 뜻 변경, `ext.edgeSuppression` 20, `videoEncoders[].smartBackground`, `rtsp.maxSessions` 최대·기본 16(MK-2625·MK-5655 12), mDNS 이름 |
| v1.09 | 2026.12.22 | 펌웨어 v0.9.8 반영: 로그인 화면(문구 사용 여부, 배너·배경 이미지)과 테마·하이라이트 색상(2.1, 3.1), 재부팅 없는 적용(4.2), `ext.dnAdcThreshold`·`dnAdcMargin`·`dnAdcPolarity`(`dnExt*` 대신), `ext.irLed`의 뜻과 기본값(8.3) |
| v1.10 | 2026.12.23 | 펌웨어 v0.9.8-aa9c657 반영: `ext.dnSchedule`·`ext.dnDays`(8.3.4), 하드웨어 모델명이 ONVIF `Model`에도 쓰임(2.1), MK-8515 값(8.2.1). 상태 LED와 포커스 한계는 OEM 기본값으로 정할 수 없음 |
| v1.11 | 2026.12.24 | 펌웨어 v0.9.8-0ad9e11 반영: 펌웨어와 OEM 파일 함께 올리기(4.1, 4.3, 7) |
| v1.12 | 2026.12.27 | 펌웨어 v0.9.8-5eae135 반영: 서비스 포트는 SSH 포트와 달라야 함(8.1.3, 8.1.5), SSH는 OEM 기본값으로 켤 수 없음(8.1.3) |
