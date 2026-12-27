---
title: M 프로토콜 (MK 시리즈 장치 검색)
description: MK 시리즈 카메라의 암호화 UDP 장치 검색·설정 프로토콜 명세. 검색 툴 개발용
---

# M 프로토콜 (MK 시리즈 장치 검색)

{::options toc_levels="2..3" /}

> 이 문서는 **MK 시리즈 카메라**가 처리하는 장치 검색 프로토콜(이 문서에서는 **M 프로토콜**)을 설명합니다. PC용 검색 툴을 새로 만들 때 필요한 패킷 형식, 암호화, 요청·응답 JSON, 처리 순서를 다룹니다.
>
> MK 시리즈는 예전 [F 프로토콜](../f/)(UDP 9010/9011, 평문)에 응답하지 않습니다.

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. 개요

| 항목 | 내용 |
| --- | --- |
| 전송 | UDP, IPv4 |
| 요청 받는 포트 | 카메라 UDP **10090** (브로드캐스트 또는 유니캐스트) |
| 응답 | 요청의 **출발 포트**로 보냄. PC가 카메라와 같은 서브넷이면 PC 주소로 유니캐스트, 아니면 `255.255.255.255`로 브로드캐스트 (v0.9.6부터 카메라에 기본 게이트웨이가 없어도 응답함) |
| 내용 | JSON (UTF-8) |
| 암호화 | AES-256-GCM. 키는 공유 키에서 HKDF-SHA256으로 방향별로 만듦 |
| 동작 조건 | 웹 설정 › 네트워크 › 포트 · 검색의 "장비 검색 툴"(기본 켜짐)이 켜져 있어야 응답 |

요청은 여덟 가지입니다.

| op | 하는 일 | 인증 |
| --- | --- | --- |
| `search` | 장치 검색, 장치 정보 | 선택 (관리자 로그인 여부를 응답에 표시) |
| `setNetwork` | IPv4 주소 변경 (고정 IP / DHCP) | 관리자 + challenge |
| `maintenance` | 시계 설정, 공장 초기화, 재부팅 | 관리자 + challenge |
| `setAccount` | 로그인한 관리자 자신의 이름·비밀번호 변경 (초기 비밀번호 설정 포함) | 관리자 + challenge |
| `setMac` | MAC 주소 기록 후 재부팅 (생산 모드에서만) | 관리자 + challenge |
| `enterProductionMode` | 설정을 모두 지우고 생산 모드로 재부팅 (생산 모드가 아닐 때만) | 관리자 + challenge |
| `recoveryRequest` | 비밀번호 복구 요청 코드 발급 | 없음 |
| `recoverAccount` | AS센터 복구 코드로 최고관리자 비밀번호 재설정 | 복구 코드 + challenge |

카메라는 형식이 맞지 않거나, 키가 다르거나, 변조·잘린 데이터그램, 평문 요청에는 **아무 응답도 하지 않습니다**. 응답이 없을 때는 먼저 키와 형식을 확인하십시오.

## 2. 데이터그램 형식

요청과 응답 모두 같은 형식입니다.

| 위치 | 길이 | 내용 |
| --- | --- | --- |
| 0 | 4 | `"MKDS"` (`4D 4B 44 53`) |
| 4 | 1 | 버전 `0x01` |
| 5 | 1 | 종류: `0x01` 요청, `0x02` 응답 |
| 6 | 2 | 예약 `00 00` |
| 8 | 12 | nonce (보낼 때마다 새 무작위 값) |
| 20 | n | AES-256-GCM 암호문 (JSON 평문과 길이 같음) |
| 20+n | 16 | GCM 인증 태그 |

- **AAD**(추가 인증 데이터)는 앞 8바이트(`MKDS` + 버전 + 종류 + 예약)입니다.
- 받은 데이터그램의 앞 8바이트가 기대한 값(응답이면 `MKDS 01 02 00 00`)과 다르거나 36바이트보다 짧으면 버립니다.

### 2.1 키 만들기

```
요청 키 = HKDF-SHA256(ikm = 공유 키 32바이트,
                      salt = "mkin_cam/devsearch",
                      info = "v1 request",  길이 32)
응답 키 = HKDF-SHA256(ikm = 공유 키 32바이트,
                      salt = "mkin_cam/devsearch",
                      info = "v1 reply",    길이 32)
```

- 툴은 **요청 키로 암호화**해서 보내고, **응답 키로 복호화**합니다.
- 방향마다 키가 달라 응답을 요청으로 되돌려 보낼 수 없습니다.
- salt와 info는 끝에 0이 없는 ASCII 바이트입니다.

### 2.2 공유 키

- 키 값은 이 문서에 싣지 않습니다. 개발 담당자에게 받아 툴에 넣으십시오.
- 키만으로는 장치 정보를 볼 수 있을 뿐이고, 설정을 바꾸려면 관리자 비밀번호가 필요합니다.

## 3. 요청과 응답

모든 요청에는 `op`와 `id`가 있습니다. `id`는 툴이 정하는 문자열(예: 무작위 16진수 16자)이며, 응답에 그대로 돌아옵니다. 툴은 `op`와 `id`가 보낸 값과 같은 응답만 받으십시오.

### 3.1 search

**요청**

```json
{"op": "search", "id": "3f9c0a1b2c3d4e5f", "user": "admin", "pass": "<비밀번호>"}
```

- `user`, `pass`는 선택입니다. 넣으면 관리자 로그인이 맞는지 `admin`으로 알려 줍니다.
- 로그인 실패는 세지 않습니다(5절). 틀린 비밀번호로 검색을 반복해도 PC가 잠기지 않습니다.

**응답**

```json
{
  "op": "search",
  "id": "3f9c0a1b2c3d4e5f",
  "challenge": "9a1f0c6e2b7d4a8c1e3f5a7b9c0d2e4f",
  "admin": true,
  "device": { ... }
}
```

| 항목 | 내용 |
| --- | --- |
| `challenge` | 16진수 32자. 이 카메라에 설정 요청을 보낼 때 넣는 값. **2분 안에 한 번만** 쓸 수 있음 |
| `admin` | `user`·`pass`가 Administrator 계정과 맞으면 `true`. 초기 상태(공장 비밀번호를 아직 바꿔야 하는 상태)면 `false` |
| `device` | 장치 정보 (아래 표) |

**`device`**

| 항목 | 형식 | 내용 |
| --- | --- | --- |
| `manufacturer` | 문자열 | 제조사 |
| `model` | 문자열 | 검색 도구에 보여 줄 모델명. MK 시리즈 v0.9.0부터 하드웨어 모델명 (예: `MK-E5535`, `hardwareModel`과 같음). 이전 펌웨어는 모델 (예: `MK-5535`) |
| `productName`, `hardwareModel`, `serialNumber` | 문자열 | 제품명 (예: `MK-E-CAM_V100`), 하드웨어 모델명 (예: `MK-E5535`), 일련번호 |
| `firmwareVersion` | 문자열 | 펌웨어 버전 (예: `0.9.8-5cebf69`. v0.9.0부터 앞에 `v` 없음, 이전은 `v0.8.0-ef3aba7`) |
| `hostname` | 문자열 | 호스트 이름 |
| `mac` | 문자열 | `aabbccddeeff` (콜론 없는 소문자 12자리) |
| `ipv4.dhcp` | bool | DHCP 사용 |
| `ipv4.address`, `ipv4.netmask`, `ipv4.gateway` | 문자열 | 지금 적용된 값 (못 읽으면 설정값) |
| `ipv4.prefix` | 정수 | 프리픽스 길이 (예: 24) |
| `ports.http`, `ports.https`, `ports.rtsp` | 정수 | 포트. 꺼진 것은 0 |
| `web` | 문자열 | 웹 주소. HTTPS가 켜져 있으면 HTTPS 주소 |
| `onvif` | 문자열 | `http://<IP>[:포트]/onvif/device_service`. ONVIF가 꺼졌거나 초기 상태면 빈 문자열 |
| `streams[]` | 배열 | `profile`, `name`, `rtsp`(RTSP 주소. 초기 상태이거나 RTSP가 꺼지면 없음), `snapshot`(스냅샷 주소, 로그인 필요) |
| `ops` | 배열 | `search` 말고 받는 요청: `setNetwork`, `maintenance`, `setAccount`, 생산 모드면 `setMac`, 생산 모드가 아니면 `enterProductionMode`, 복구 공개 키가 들어 있는 펌웨어면 `recoveryRequest`·`recoverAccount` |
| `productionMode` | bool | 생산 모드 |
| `initialState` | bool | 관리자 비밀번호를 아직 정하지 않은 초기 상태. 이때는 웹과 장치 검색만 동작. OEM 프로파일로 초기 비밀번호 변경 강제를 켠 제품만 해당하며, 기본 출하 제품은 공장 비밀번호(`1234`)로 바로 쓰므로 `false` |
| `recording` | 문자열 | `NoStorage` · `Idle` · `Recording` |
| `uptimeSec` | 정수 | 가동 시간(초) |

> 💡 새 필드가 생길 수 있으니 모르는 항목은 무시하고, 없는 항목은 기본값으로 처리하십시오. 요청을 보내기 전에 `ops`에 그 요청이 있는지 확인하십시오.

### 3.2 설정 요청의 공통 항목

`setNetwork`, `maintenance`, `setAccount`, `setMac`, `enterProductionMode`는 아래 항목이 모두 필요합니다(`recoverAccount`는 `user`·`pass` 대신 `code`, 3.9).

| 항목 | 내용 |
| --- | --- |
| `op`, `id` | 요청 이름, 툴이 정한 값 |
| `mac` | 대상 카메라 MAC. `aabbccddeeff`, `AA:BB:..`, `AA-BB-..` 모두 됨 |
| `challenge` | 대상 카메라의 최근 `search` 응답에서 받은 값 |
| `user`, `pass` | Administrator 계정 (초기 상태에서는 `setAccount`만 공장 비밀번호로 가능) |

- `mac`이 다른 카메라는 응답하지 않습니다. 브로드캐스트로 보내도 대상 카메라만 처리합니다.
- 응답에는 `op`, `id`, `mac`, `result`가 들어 있습니다. 모든 요청에 공통인 결과는 아래와 같습니다.

| result | 뜻 |
| --- | --- |
| `ok` | 성공 |
| `badChallenge` | challenge가 없거나, 2분이 지났거나, 이미 썼거나, 다른 카메라의 것 |
| `authFailed` | 사용자가 없음, Administrator가 아님, 비밀번호 틀림, 아직 비밀번호를 정하지 않음(초기 상태) |
| `failed` | 카메라 안에서 적용 실패 |

`badChallenge`나 `authFailed`를 받았다면 다시 `search`해서 새 challenge를 받은 뒤 보내십시오. challenge는 결과와 상관없이 한 번 쓰면 없어집니다.

### 3.3 setNetwork

```json
{"op": "setNetwork", "id": "...", "mac": "aabbccddeeff", "challenge": "...",
 "user": "admin", "pass": "...",
 "dhcp": false, "address": "192.168.0.10", "prefix": 24, "gateway": "192.168.0.1"}
```

| 항목 | 내용 |
| --- | --- |
| `dhcp` | `true`면 DHCP. 아래 항목은 무시 |
| `address` | 고정 IP. 0.x, 127.x, 224 이상, 네트워크 주소, 브로드캐스트 주소는 안 됨 |
| `prefix` | 1~30 정수 (서브넷 마스크가 아니라 프리픽스 길이) |
| `gateway` | 같은 서브넷 안의 주소. 빈 문자열이면 게이트웨이 없음 |

| result | 뜻 |
| --- | --- |
| `badAddress` | IP가 잘못됨 |
| `badPrefix` | 프리픽스가 1~30이 아님 |
| `badGateway` | 게이트웨이가 잘못됐거나 다른 서브넷 |

- 지금 설정과 같으면 아무것도 하지 않고 `ok`입니다.
- 포트는 바꾸지 않습니다. 재부팅 없이 바로 적용하고, 감사 로그에 남습니다.
- 서브넷 마스크를 받는 UI라면 프리픽스로 바꿔서 보내십시오(255.255.255.0 → 24).

### 3.4 maintenance

```json
{"op": "maintenance", "id": "...", "mac": "...", "challenge": "...", "user": "admin", "pass": "...",
 "utc": 1765263600, "factoryDefault": false, "keepNetwork": false, "reboot": true}
```

| 항목 | 내용 |
| --- | --- |
| `utc` | 선택. UTC 초(2000-01-01 ~ 2100-01-01). 있으면 시간 방식을 수동(Manual)으로 바꾸고 시계를 맞춤 |
| `factoryDefault` | 공장 초기화 (재부팅 포함) |
| `keepNetwork` | 공장 초기화 때 네트워크 설정은 남김 (v0.9.3까지는 생산 모드에서 무시하고 전체 초기화). 생산 모드에서도 네트워크만 남기고 나머지는 모두 초기화하며, 생산 모드가 끝남 |
| `reboot` | 재부팅 |

- 순서: 시계 설정 → 공장 초기화 또는 재부팅. 둘 다 `true`면 공장 초기화만 합니다.
- 공장 초기화·재부팅은 응답을 보낸 **2초 뒤**에 합니다. 이미 예약된 작업이 있으면 `failed`입니다.
- `utc` 범위가 틀리면 `badTime`입니다.

### 3.5 setAccount

```json
{"op": "setAccount", "id": "...", "mac": "...", "challenge": "...",
 "user": "admin", "pass": "<지금 비밀번호>", "newPass": "<새 비밀번호>", "newUser": ""}
```

- 로그인한 Administrator **자기 계정**의 비밀번호(`newPass`)와 이름(`newUser`, 선택)을 바꿉니다.
- **초기 상태에서도 됩니다.** 이때 `pass`는 공장 비밀번호이고 `newPass`가 꼭 필요합니다. 성공하면 웹에서 초기 비밀번호를 정한 것과 같아져 RTSP·ONVIF 등이 재부팅 없이 시작합니다. 검색 툴에서 새 카메라의 초기 비밀번호를 정할 때 씁니다.
- 비밀번호와 이름 규칙은 웹과 같습니다.

| result | 뜻 |
| --- | --- |
| `badPassword` | 새 비밀번호가 규칙에 맞지 않음. `detail`에 규칙 이름(예: `length`). 초기 상태에서 `newPass`가 없거나 공장 비밀번호와 같으면 `detail` = `reuse` |
| `badUser` | 새 이름이 규칙에 맞지 않거나 이미 있음. `detail`에 이유 |
| `notAllowed` | 최고관리자 계정은 이름을 바꿀 수 없음 |

### 3.6 setMac

```json
{"op": "setMac", "id": "...", "mac": "...", "challenge": "...", "user": "admin", "pass": "...",
 "newMac": "001122334455"}
```

- 생산 모드 카메라만 받습니다(`device.ops`에 `setMac`이 있을 때). 아니면 `notProductionMode`입니다.
- `newMac`은 12자리 16진수(콜론·하이픈 허용), 유니캐스트(첫 바이트의 최하위 비트 0), `000000000000`·`ffffffffffff`가 아니어야 합니다. 아니면 `badMac`입니다.
- 지금 MAC과 같으면 아무것도 하지 않고 `ok`입니다. 바꾸면 응답 2초 뒤 재부팅하고, 재부팅 후 새 MAC으로 동작합니다.
- 설정에 저장된 비밀번호 등 비밀값은 MAC에서 만든 키로 암호화되어 있어, 카메라가 MAC을 쓰기 전에 새 키로 다시 암호화합니다(v0.9.6부터). 이 변환에 실패하면 MAC을 바꾸지 않고 `failed`를 돌려줍니다. 이미 풀 수 없는 비밀값(다른 MAC으로 암호화된 값)은 그대로 두고 MAC을 바꿉니다(v0.9.8-0ad9e11부터. 이전에는 `failed`).

### 3.7 enterProductionMode

생산 라인에서 이미 출하 초기화한 카메라를 다시 **생산 모드**로 되돌립니다([생산 모드 가이드](../../mk-series/production/)).

```json
{"op": "enterProductionMode", "id": "...", "mac": "...", "challenge": "...", "user": "admin", "pass": "..."}
```

- 생산 모드가 아닌 카메라만 `device.ops`에 이 요청이 있습니다. 이미 생산 모드면 아무것도 하지 않고 `ok`입니다.
- 성공하면 응답 2초 뒤 **네트워크를 포함한 모든 설정을 지우고**(전체 공장 초기화와 같음) 재부팅합니다. 다시 시작하면 생산 모드입니다: 관리자는 `admin`/공장 비밀번호이고, `setMac`을 다시 쓸 수 있습니다.
- 감사기록 등 로그는 지우지 않습니다(생산 모드가 끝나는 출하 초기화 때 지워짐). 요청은 감사기록에 남습니다.
- 결과는 3.2의 공통 결과(`ok`·`authFailed`·`badChallenge`·`failed`)입니다.

### 3.8 recoveryRequest

최고관리자(`admin`) 비밀번호를 잊었을 때 복구를 시작합니다. 로그인과 challenge가 필요 없습니다. mInstaller2는 v1.06부터 이 요청과 `recoverAccount`를 [비밀번호 복구](../../mInstaller/#91-비밀번호-복구-m-장치) 창에서 씁니다.

```json
{"op": "recoveryRequest", "id": "...", "mac": "aabbccddeeff"}
```

응답:

```json
{"op": "recoveryRequest", "id": "...", "mac": "aabbccddeeff", "result": "ok",
 "request": "XXXXX-XXXXX-...-XXXXX", "validSec": 86400}
```

| 항목 | 내용 |
| --- | --- |
| `request` | **복구 요청 코드**. 고객이 AS센터에 보낼 문자열(약 100자). MAC, 시리얼, 모델, 카메라가 만든 무작위 값(nonce)이 들어 있음 |
| `validSec` | 요청 코드 유효 시간(초). 86400 = 24시간 |
| `result` | `ok` 또는 `failed`(복구 기능이 없는 펌웨어 등) |

- 요청 코드는 카메라 메모리에만 있습니다. 카메라가 재부팅하거나 앱이 다시 시작하면 그전 요청 코드는 쓸 수 없습니다.
- 최근 4개 요청까지 유효합니다. 더 요청하면 가장 오래된 것부터 무효가 됩니다.
- 요청 코드 발급은 감사 로그에 남습니다.

### 3.9 recoverAccount

AS센터가 서명한 **복구 코드**로 최고관리자 비밀번호를 바꿉니다. 예전 비밀번호는 필요 없습니다. 다른 설정 요청처럼 직전 `search`의 `challenge`가 필요합니다.

```json
{"op": "recoverAccount", "id": "...", "mac": "aabbccddeeff", "challenge": "...",
 "code": "<AS센터의 복구 코드>", "newPass": "<새 비밀번호>"}
```

| result | 뜻 |
| --- | --- |
| `ok` | 최고관리자 비밀번호를 `newPass`로 바꿈. 그전에 발급한 요청 코드는 모두 무효 |
| `badChallenge` | challenge가 없거나 지났거나 이미 씀 (3.2와 같음) |
| `badCode` | 코드 형식이 틀렸거나, 이 카메라·유효한 요청 코드에 맞는 서명이 아님, 또는 실패가 많아 잠시 거부됨 |
| `badPassword` | 새 비밀번호가 규칙에 맞지 않음. `detail`에 규칙 이름. 코드는 그대로 유효하므로 다른 비밀번호로 다시 보냄 |
| `failed` | 카메라 안에서 적용 실패, 복구 기능이 없음 |

- 초기 상태 카메라에서도 됩니다. 성공하면 웹에서 초기 비밀번호를 정한 것과 같습니다.
- `badCode`는 보낸 IP별로 셉니다(5절 실패 제한). 60초 안에 5번이면 60초 동안 그 IP의 복구를 거부합니다(응답은 `badCode`).
- 성공은 감사 로그에 남습니다.

### 3.10 복구 코드 형식

검색 툴은 요청 코드와 복구 코드를 문자열 그대로 보여 주고 받기만 하면 됩니다. 아래는 AS센터 프로그램을 만들 때 필요한 내용입니다.

| 코드 | 바이트 구성 |
| --- | --- |
| 요청 코드 | 버전(1) = 1 · 종류(1) = 1 · MAC(6) · nonce(10) · 시리얼 길이(1) · 시리얼 · 모델 길이(1) · 모델 · 검사(2) |
| 복구 코드 | 버전(1) = 1 · 종류(1) = 2 · 서명 r‖s (64, 빅 엔디언) · 검사(2) |

- 검사 = 앞부분 전체의 SHA-256 앞 2바이트. 잘못 옮겨 적은 코드를 서명 확인 전에 거릅니다.
- 문자: RFC 4648 base32(`A`–`Z`, `2`–`7`), 패딩 없이 5글자씩 `-`로 묶습니다. 읽을 때는 대소문자·공백·`-`를 무시하고 `0`·`1`·`8`을 `O`·`I`·`B`로 읽습니다. 요청 코드는 약 100자(시리얼이 UUID일 때), 복구 코드는 109자입니다.
- 서명: ECDSA P-256 / SHA-256. 서명하는 메시지 = ASCII `mkin_cam recovery v1` · `0x00` · MAC(6) · nonce(10) · 동작(1) = `0x01`(최고관리자 비밀번호). Windows CNG(`BCryptSignHash`, P-256)는 바로 r‖s 형식으로 서명합니다.
- 서명 키(개인 키)는 제조사 AS센터만 가지고 있고, 카메라에는 공개 키만 들어 있습니다. 공개 키가 없는 펌웨어는 `ops`에 두 요청이 없습니다.

## 4. 검색 툴 구현 순서

1. UDP 소켓을 만들고 `SO_BROADCAST`를 켠 뒤 **아무 포트**(0)에 바인드합니다. 응답은 이 소켓의 포트로 옵니다.
2. `search` 요청을 만들어 요청 키로 암호화한 뒤 `255.255.255.255:10090`(카드가 여러 개면 카드별 브로드캐스트 주소)로 보냅니다.
3. 2초 정도 응답을 모읍니다. 응답 키로 복호화되지 않는 것은 버리고, `op` = `search`, `id`가 같은 것만 받습니다. `device.mac`으로 중복을 없앱니다.
4. 목록에 모델, MAC, IP/프리픽스/게이트웨이, DHCP 여부, 펌웨어, 웹 주소, 초기 상태, 녹화 상태를 표시합니다. `initialState`가 `true`인 카메라는 "비밀번호 설정 필요"로 표시하고 `setAccount`로 초기 비밀번호를 정하게 합니다. `productionMode`가 `true`인 카메라는 생산 모드로 표시합니다.
5. 설정을 바꿀 때는 **바로 직전에 그 카메라만 다시 search**해서 새 challenge를 받고, 설정 요청을 같은 방식으로 보낸 뒤 `op`·`id`가 같은 응답을 기다립니다(3초 정도).
6. 결과를 보여 주고, `setNetwork` 뒤에는 다시 검색해서 바뀐 주소를 확인합니다.

> 💡 서브넷이 다른 카메라는 브로드캐스트로 응답하므로 같은 LAN의 다른 PC에서도 그 응답이 보일 수 있습니다. 내용은 암호화되어 있고, 툴은 `id`로 자기 응답을 가려내면 됩니다.

## 5. 보안 동작

| 항목 | 동작 |
| --- | --- |
| challenge | `search` 응답마다 새로 발급. 2분 안에 한 번만 사용 가능. 녹화한 요청을 다시 보내도 처리하지 않음 |
| 로그인 | Administrator만 인정. 초기 상태에서는 `setAccount`만 공장 비밀번호로 가능 |
| 실패 제한 | 로그인 실패는 세지 않음: 검색 툴은 잠기지 않고, 웹의 로그인 실패 제한(계정 잠금)에도 들어가지 않음. `recoverAccount`의 `badCode`만 보낸 IP별로 60초 안에 5번이면 그 IP의 복구를 60초 동안 거부 |
| 감사 로그 | IP·MAC·계정 변경, 공장 초기화, 재부팅, 시계 설정, 생산 모드 전환, 복구 요청 코드 발급, 복구 코드로 비밀번호 변경을 보낸 IP·계정과 함께 남김 |
| 비밀번호 복구 | 복구 코드는 카메라가 내준 nonce 하나에 대한 AS센터 서명이라 그 카메라·그 요청에만 맞고, 성공하면 모든 요청 코드가 무효가 되어 한 번만 쓸 수 있음 |
| 끄기 | 웹의 "장비 검색 툴"을 끄면 어떤 요청에도 응답하지 않음 |

### 5.1 인스톨러의 HTTP·RTSP 요청 서명

검색 툴이 카메라의 웹 API(스냅샷, 로그, 재부팅 등)와 RTSP(미리보기)에 직접 요청할 때는 User-Agent에 서명을 붙입니다. 카메라는 서명이 맞는 웹 API 요청의 로그인 실패를 웹의 로그인 실패 제한에 세지 않고, 잠금으로 거부하지도 않으며, 감사기록에도 남기지 않습니다. 사용자가 툴에 비밀번호를 잘못 넣어도 그 계정이 웹에서 잠기지 않게 하려는 것입니다.

| 항목 | 값 |
| --- | --- |
| 형식 | User-Agent에 ` mk-installer/<64자 16진수 소문자>`를 덧붙임 |
| 키 | HKDF-SHA256(공유 키, salt `mkin_cam/devsearch`, info `v1 installer`), 32바이트 |
| 서명 | HMAC-SHA256(키, 바인딩) |
| 바인딩 (HTTP) | `http:` + 그 요청 `Authorization: Digest` 헤더의 `nonce` 값 |
| 바인딩 (RTSP) | `rtsp:` + 카메라 MAC(`aabbccddeeff`). RTSP 클라이언트(ffmpeg 등)는 nonce를 받기 전에 User-Agent를 정하기 때문 |

- 공유 키는 툴에도 들어 있으므로 서명은 "이 요청이 검색 툴에서 왔다"는 표시일 뿐이고, 요청 자체에는 여전히 올바른 계정이 필요합니다.
- RTSP는 지금 로그인 실패를 세지 않으므로 카메라가 서명을 확인하지 않습니다.

## 6. 예제

### 6.1 Python

`cryptography` 패키지가 필요합니다(`pip install cryptography`).

```python
#!/usr/bin/env python3
import json, secrets, socket, time
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

PORT = 10090
REQUEST, REPLY = 1, 2


def header(kind):
    return b"MKDS" + bytes([1, kind, 0, 0])


def derive(shared, kind):
    info = b"v1 request" if kind == REQUEST else b"v1 reply"
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=b"mkin_cam/devsearch", info=info).derive(shared)


def seal(shared, obj):
    nonce = secrets.token_bytes(12)
    aad = header(REQUEST)
    return aad + nonce + AESGCM(derive(shared, REQUEST)).encrypt(nonce, json.dumps(obj).encode(), aad)


def unseal(shared, data):
    aad = header(REPLY)
    if len(data) < 36 or data[:8] != aad:
        return None
    try:
        return json.loads(AESGCM(derive(shared, REPLY)).decrypt(data[8:20], data[20:], aad))
    except Exception:
        return None


def exchange(shared, req, wait=2.0, to="255.255.255.255"):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    s.bind(("", 0))
    s.sendto(seal(shared, req), (to, PORT))
    out, end = [], time.time() + wait
    while time.time() < end:
        s.settimeout(max(0.01, end - time.time()))
        try:
            data, _ = s.recvfrom(65535)
        except socket.timeout:
            break
        r = unseal(shared, data)
        if r and r.get("op") == req["op"] and r.get("id") == req["id"]:
            out.append(r)
    s.close()
    return out


def search(shared, user=None, password=None):
    req = {"op": "search", "id": secrets.token_hex(8)}
    if user:
        req.update(user=user, **{"pass": password})
    found = {}
    for r in exchange(shared, req):
        found[r["device"]["mac"]] = r
    return list(found.values())


def set_network(shared, mac, user, password, address=None, prefix=24, gateway="", dhcp=False):
    # 대상 카메라의 새 challenge를 받는다 (2분, 한 번만)
    target = [r for r in search(shared) if r["device"]["mac"] == mac]
    if not target:
        return "notFound"
    req = {"op": "setNetwork", "id": secrets.token_hex(8), "mac": mac,
           "challenge": target[0]["challenge"], "user": user, "pass": password, "dhcp": dhcp}
    if not dhcp:
        req.update(address=address, prefix=prefix, gateway=gateway)
    res = exchange(shared, req, wait=3.0)
    return res[0]["result"] if res else "noAnswer"


if __name__ == "__main__":
    shared = bytes.fromhex(open("shared.key").read().strip())  # 공유 키 (2.2절)
    for r in search(shared):
        d, v4 = r["device"], r["device"]["ipv4"]
        print(d["mac"], f'{v4["address"]}/{v4["prefix"]}', v4["gateway"], "DHCP" if v4["dhcp"] else "static",
              d["model"], d["firmwareVersion"], d["web"], "초기 상태" if d["initialState"] else "")
```

### 6.2 C# (.NET 6 이상)

Windows 툴에서 쓰는 암호화·복호화 부분입니다. .NET의 `HKDF`, `AesGcm`을 씁니다.

```csharp
using System;
using System.Linq;
using System.Security.Cryptography;
using System.Text;

static class MProtocol
{
    const byte Request = 1, Reply = 2;
    static readonly byte[] Salt = Encoding.ASCII.GetBytes("mkin_cam/devsearch");

    static byte[] Header(byte kind) => new byte[] { (byte)'M', (byte)'K', (byte)'D', (byte)'S', 1, kind, 0, 0 };

    static byte[] Key(byte[] shared, byte kind) =>
        HKDF.DeriveKey(HashAlgorithmName.SHA256, shared, 32, Salt,
                       Encoding.ASCII.GetBytes(kind == Request ? "v1 request" : "v1 reply"));

    public static byte[] Seal(byte[] shared, string json)
    {
        var aad = Header(Request);
        var nonce = RandomNumberGenerator.GetBytes(12);
        var plain = Encoding.UTF8.GetBytes(json);
        var cipher = new byte[plain.Length];
        var tag = new byte[16];
        using var gcm = new AesGcm(Key(shared, Request));
        gcm.Encrypt(nonce, plain, cipher, tag, aad);
        return aad.Concat(nonce).Concat(cipher).Concat(tag).ToArray();
    }

    // 형식·키가 맞지 않으면 null
    public static string? Open(byte[] shared, byte[] d)
    {
        var aad = Header(Reply);
        if (d.Length < 36 || !d.AsSpan(0, 8).SequenceEqual(aad)) return null;
        var nonce = d.AsSpan(8, 12);
        var cipher = d.AsSpan(20, d.Length - 36);
        var tag = d.AsSpan(d.Length - 16, 16);
        var plain = new byte[cipher.Length];
        try
        {
            using var gcm = new AesGcm(Key(shared, Reply));
            gcm.Decrypt(nonce, cipher, tag, plain, aad);
            return Encoding.UTF8.GetString(plain);
        }
        catch (CryptographicException) { return null; }
    }
}
```

## 7. 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| 응답이 하나도 없음 | 공유 키가 맞는지, 헤더 8바이트(`MKDS 01 01 00 00`)와 AAD, HKDF salt·info 문자열, 요청 키로 암호화했는지. PC 방화벽이 툴 포트 수신을 막지 않는지. 카메라의 "장비 검색 툴"이 켜져 있는지 |
| 같은 서브넷 카메라만 안 보임 | 같은 서브넷이면 PC 주소로 유니캐스트 응답이 오므로 방화벽에서 툴 프로그램의 UDP 수신 허용 |
| `admin`이 계속 `false` | Administrator 계정인지, 비밀번호가 맞는지, 초기 상태(`initialState`)가 아닌지 |
| `enterProductionMode`가 `ops`에 없음 | 이미 생산 모드이거나 v0.8.0보다 오래된 펌웨어 |
| `badChallenge` | 설정 요청 직전에 그 카메라를 다시 search 했는지. 같은 challenge를 두 번 쓰지 않았는지 |
| 설정 요청에 응답 없음 | `mac`이 대상 카메라의 MAC인지 |
| MI-IP 카메라가 안 보임 | MI-IP 시리즈는 [F 프로토콜](../f/)만 지원. 두 종류를 함께 찾으려면 두 프로토콜로 함께 검색 |

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.09 | 최초 작성 |
| v1.01 | 2026.12.15 | 펌웨어 v0.7.0 반영: 관리자 비밀번호 복구 요청 `recoveryRequest`·`recoverAccount`, 복구 코드 형식 |
| v1.02 | 2026.12.17 | 펌웨어 v0.8.0 반영: 생산 모드 전환 `enterProductionMode`(3.7), 설정 요청의 로그인 실패를 세지 않음(복구 코드 실패만 제한), 인스톨러 HTTP·RTSP 요청 서명(5.1) |
| v1.03 | 2026.12.17 | 펌웨어 v0.9.0 반영: 검색 응답 `model`은 하드웨어 모델명, `productName` 예, `firmwareVersion` 앞 `v` 없음 |
| v1.04 | 2026.12.18 | 펌웨어 v0.9.2 기준 예시, 개정 이력을 문서 끝으로 옮김 |
| v1.05 | 2026.12.22 | 펌웨어 v0.9.7 이후(c4040f1) 반영: 제품명 예 `MK-E-CAM_V100`, 생산 모드에서도 `keepNetwork` 적용(3.4), `setMac` 때 비밀값 다시 암호화(3.6), 게이트웨이가 없는 카메라의 검색 응답 |
| v1.06 | 2026.12.22 | 펌웨어 버전 예를 v0.9.8로 바꿈 |
| v1.07 | 2026.12.24 | 펌웨어 v0.9.8-0ad9e11 반영: 풀 수 없는 비밀값이 남아 있어도 `setMac` 가능(3.6) |
| v1.08 | 2026.12.27 | mInstaller2 v1.06이 `recoveryRequest`·`recoverAccount`를 지원(3.8, 3.9) |
