---
title: MK 시리즈 HTTP API
description: MK 시리즈 카메라의 RTSP 영상, 스냅샷, SD 녹화 재생, 설정을 HTTP(JSON) API로 다루는 방법. 요청·응답 예시와 필드 값 범위
---

# MK 시리즈 HTTP API

{::options toc_levels="2..3" /}

> 이 문서는 VMS, 관제 프로그램, 스크립트에서 **MK 시리즈 IP 카메라**의 영상을 받고, SD 녹화를 재생하고, 설정을 읽고 바꾸는 방법을 설명합니다.
>
> MK 시리즈는 `xxx.cgi?action=...` 형태의 CGI 대신 **JSON REST API**(`/api/v1/...`)를 씁니다. 웹 화면도 이 API만으로 동작하므로, 웹에서 할 수 있는 일은 모두 API로 할 수 있습니다. ONVIF와 같은 기능을 부르므로 웹·API·ONVIF의 설정과 동작이 같습니다.
>
> 예시는 MK-5535 펌웨어 v0.2.0 기준이며(AI 객체 크기·제외 영역·객체 스냅샷, 회전 90°는 v0.5.0, 영상에 객체 박스 표시는 v0.7.0, 오디오 감지·오디오 파일·오디오 동작·모션 감지 연동은 v0.8.0 소스 기준으로 만든 예, 장치 정보·`brand`·`deviceName`·프로파일 추가는 v0.9.0, `sysFreq`·`lineHdr`는 v0.9.1, 영상 조정 `ext`·`options`·`status`는 v0.9.2, 제품명·`awbGain*`·`smartBackground`·`spaceKnown`은 v0.9.7 이후, 주야간 ADC·IR LED·오디오 스케줄은 v0.9.8, 전면 LED·LED 동작·주야간 스케줄·포커스 한계는 v0.9.8-aa9c657, HTTPS 인증서·펌웨어와 OEM 동시 업그레이드는 v0.9.8-0ad9e11, SSH·워치독 보고서는 v0.9.8-5eae135 소스 기준), 카메라 주소는 `192.168.0.100`으로 바꿔 적었습니다.

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. 기본 규칙

### 1.1 주소와 포트

| 항목 | 값 |
| --- | --- |
| API 주소 | `https://<카메라 IP>/api/v1/<경로>` |
| HTTP(80)로 요청하면 | `302`로 HTTPS 주소로 보냄. 처음부터 HTTPS를 쓰십시오 |
| 인증서 | 기본은 장치가 만든 자체 서명 인증서(바꾸기: 7.8절). 자체 서명이면 클라이언트에서 인증서 검사를 끄거나(`curl -k`) 장치 인증서를 신뢰 목록에 넣으십시오 |
| 데이터 형식 | 요청·응답 모두 JSON (`Content-Type: application/json`, UTF-8) |
| 시간 형식 | 응답은 epoch 밀리초(`...Ms`), epoch 초(`utc`, `lastSeen` 등), ISO 8601 UTC(`2026-12-09T09:30:00.000Z`). 요청의 시간 값은 epoch 밀리초와 ISO 8601 UTC를 모두 받음 |
| 좌표 | 영상 위의 위치. 항목마다 범위가 다름: AI·녹화 등은 `0~1`(왼쪽 위 0,0), OSD·마스크는 ONVIF 방식 `-1~1`(가운데 0,0, 위쪽이 +) |
| 기간 | ONVIF와 같은 xs:duration (`PT5S` = 5초, `PT1M30S` = 1분 30초) |

기본 포트는 HTTP 80, HTTPS 443, RTSP 554, RTSPS 322이며 7.2절 API나 웹의 **설정 → 네트워크 → 서비스**에서 바꿀 수 있습니다.

### 1.2 인증

모든 API는 **HTTP Digest 인증**(RFC 7616)을 씁니다. Basic 인증은 받지 않습니다.

| 항목 | 값 |
| --- | --- |
| realm | `mkin_cam` |
| algorithm | `SHA-256`, `MD5` (장치가 두 방식을 모두 제시) |
| qop | `auth` |
| 재전송 방지 | 같은 nonce에서 같은 `nc` 값은 한 번만 받음. 만료된 nonce는 `stale=true`로 다시 요청하게 함 |

인증 없이 요청하면 아래처럼 응답합니다.

```
HTTP/1.1 401 Unauthorized
WWW-Authenticate: Digest realm="mkin_cam", qop="auth", algorithm=SHA-256, nonce="00000000000009acd25a...b36c"
WWW-Authenticate: Digest realm="mkin_cam", qop="auth", algorithm=MD5, nonce="00000000000009acd25a...b36c"

{"error":{"code":"NotAuthorized","message":"authentication required"}}
```

계정은 웹·RTSP·ONVIF가 함께 쓰는 사용자 목록입니다. 권한은 3단계입니다.

| 권한 | 할 수 있는 일 |
| --- | --- |
| User | 영상·재생·설정 조회 (비밀값 제외) |
| Operator | User + 영상·이벤트·녹화 등 설정 변경 |
| Administrator | Operator + 사용자·네트워크 포트·보안·시스템(재부팅, 업그레이드 등) |

각 API 표의 **권한** 칸은 그 요청에 필요한 최소 권한입니다.

| 상황 | 응답 |
| --- | --- |
| 공장 초기 상태(초기 비밀번호 변경 전, OEM 프로파일로 변경 강제를 켠 제품만) | `/session`, `/capabilities`, `PUT /session/password` 말고는 `403 PasswordChangeRequired` |
| 로그인 연속 실패 (로그인 실패 제한을 켰을 때, 기본 5회) | 그 계정을 잠시 막음: `403 LoginLocked`, `Retry-After` 헤더에 남은 초 |

### 1.3 메서드

| 메서드 | 뜻 |
| --- | --- |
| `GET` | 조회 |
| `PUT` | 설정을 보냄. **빠진 필드는 기본값이 됨** (영상 인코더처럼 보낸 필드만 바꾸는 API는 따로 표시) |
| `PATCH` | 보낸 필드만 바꿈 (JSON Merge Patch). 표에 `PATCH`가 있는 설정만 받음 |
| `POST` | 동작 실행, 항목 추가 |
| `DELETE` | 항목 삭제 |

설정을 바꿀 때는 **바꿀 필드만 `PATCH`**로 보내거나, `GET`으로 받은 값을 고쳐 **전체를 `PUT`**하십시오. 일부 필드만 `PUT`하면 나머지가 기본값으로 돌아갑니다.

> ⚠️ 문자열 목록 값(enum)에 없는 값을 보내면 오류 대신 그 항목의 첫 번째 값으로 바뀌는 경우가 있습니다. 표에 적힌 값만 보내십시오.

### 1.4 응답과 오류

성공하면 `200`과 JSON 본문을 돌려줍니다. 설정 변경처럼 돌려줄 값이 없으면 `{}`입니다. 실패하면 아래 형식입니다.

```json
{ "error": { "code": "InvalidArgVal", "message": "maxFailures: 5..20" } }
```

| HTTP | code 예 | 뜻 |
| --- | --- | --- |
| 400 | `InvalidArgVal`, `ConfigModify`, `PasswordTooWeak` 등 | 요청 값이 틀림. `message`에 틀린 필드나 범위가 들어 있음 |
| 401 | `NotAuthorized` | 인증 필요 또는 실패 (Digest 응답 다시 계산) |
| 403 | `NotAuthorized` | 권한 부족 (`message`: `insufficient user level`) |
| 403 | `PasswordChangeRequired`, `LoginLocked` | 1.2절 |
| 404 | `NoEntity`, `NoProfile`, `NoConfig` | 경로나 토큰이 없음 |
| 404 | `ActionNotSupported` | 이 모델이 지원하지 않는 기능 (예: 녹화 없는 모델의 `/recording`) |
| 405 | `MethodNotAllowed` | 경로는 있으나 메서드가 틀림 |
| 409 | `Busy` | 다른 작업(업로드 등) 진행 중 |
| 413 | `TooLarge` | 파일이 너무 큼 |
| 507 | `NoSpace` | 데이터 파티션에 업로드한 펌웨어 파일을 저장할 공간이 없음 |
| 503 | `NotReady`, `PushLimit` 등 | 아직 준비되지 않음(SD 카드 없음 등), 펌웨어 업그레이드 중 |

예:

```
GET /api/v1/nothing            → 404 {"error":{"code":"NoEntity","message":"/api/v1/nothing"}}
DELETE /api/v1/device/info     → 405 {"error":{"code":"MethodNotAllowed","message":"DELETE"}}
PUT /api/v1/media/video-encoders/VideoEncoderConfig_0 {"rateControl":{"bitrateLimit":99999}}
                               → 400 {"error":{"code":"ConfigModify","message":"bitrateLimit"}}
```

### 1.5 호출 예

```bash
curl -k --digest -u admin:<비밀번호> https://192.168.0.100/api/v1/device/info
```

```bash
curl -k --digest -u admin:<비밀번호> -X PATCH -H 'Content-Type: application/json' -d '{"rateControl":{"bitrateLimit":4096}}' https://192.168.0.100/api/v1/media/video-encoders/VideoEncoderConfig_0
```

Python (`requests`):

```python
import requests
from requests.auth import HTTPDigestAuth

cam = "https://192.168.0.100/api/v1"
s = requests.Session()
s.auth = HTTPDigestAuth("admin", "<비밀번호>")
s.verify = False  # 자체 서명 인증서

info = s.get(f"{cam}/device/info").json()
print(info["model"], info["firmwareVersion"])

r = s.patch(f"{cam}/recording/configuration", json={"enabled": True, "mode": "Always"})
r.raise_for_status()
```

## 2. 실시간 영상 (RTSP)

### 2.1 스트림 주소

기본 프로파일은 3개입니다.

| 프로파일 | 기본 주소 | 영상 인코더 | 기본 영상 |
| --- | --- | --- | --- |
| `Profile_1` (메인) | `rtsp://<IP>/Profile_1` | `VideoEncoderConfig_0` | H.264, 2592×1944, 30fps |
| `Profile_2` (서브) | `rtsp://<IP>/Profile_2` | `VideoEncoderConfig_1` | H.264, 640×480, 30fps |
| `Profile_3` (JPEG) | `rtsp://<IP>/Profile_3` | `VideoEncoderConfig_2` | MJPEG, 640×480, 15fps |

- RTSP 포트를 554에서 바꿨다면 `rtsp://<IP>:<포트>/Profile_1` 형식입니다.
- 스트림별 경로를 바꿀 수 있습니다(예: `/stream1`, 2.2절 `paths`).
- RTSP도 **Digest 인증**을 씁니다(realm `mkin`, 펌웨어 v0.6.0 이전은 `happytimesoft`). Basic 인증은 기본으로 꺼져 있습니다.

**프로파일의 RTSP 주소 조회**

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/media/profiles/{프로파일}/stream` | User |

응답:

```json
{
  "rtsp": "rtsp://192.168.0.100/Profile_1",
  "rtspPath": "/Profile_1",
  "websocket": "/rtsp-over-ws",
  "video": {
    "token": "VideoEncoderConfig_0",
    "name": "VideoEncoderConfig_0",
    "encoding": "H264",
    "resolution": { "width": 2592, "height": 1944 },
    "rateControl": { "frameRateLimit": 30.0, "bitrateLimit": 6144, "constantBitRate": false },
    "govLength": 30,
    "profile": "High",
    "quality": 5.0,
    "guaranteedFrameRate": false,
    "smartBackground": true,
    "multicast": { "address": { "type": "IPv4", "address": "" }, "port": 0, "ttl": 1, "autoStart": false },
    "useCount": 1
  }
}
```

| 필드 | 내용 |
| --- | --- |
| `rtsp` | 요청한 호스트 이름과 RTSP 포트로 만든 주소 |
| `rtspPath` | 스트림 경로 (바꾼 경로가 있으면 그 값, 추가한 프로파일은 `/<이름>`) |
| `websocket` | RTSP over WebSocket 경로 |
| `video` | 이 프로파일의 영상 인코더 설정 (5.2절) |

### 2.2 RTSP 설정

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/rtsp-settings` | Administrator |
| `PUT` / `PATCH /api/v1/device/rtsp-settings` | Administrator |

응답:

```json
{
  "requireAuth": true,
  "basicAuth": false,
  "udp": true,
  "tcp": true,
  "http": true,
  "websocket": true,
  "multicast": false,
  "rtsps": false,
  "rtspsPort": 322,
  "rtspsListening": 0,
  "maxSessions": 16,
  "sessionTimeoutSec": 60,
  "rtpPortBase": 22000,
  "paths": {}
}
```

요청 예 (RTSPS를 켜고 메인 스트림 경로를 `/stream1`로):

```json
{ "rtsps": true, "paths": { "Profile_1": "/stream1" } }
```

| 필드 | 형식 | 값 범위 | 기본값 |
| --- | --- | --- | --- |
| `requireAuth` | bool | RTSP 인증 요구 | `true` |
| `basicAuth` | bool | Basic 인증도 받음 | `false` |
| `udp` | bool | RTP/UDP | `true` |
| `tcp` | bool | RTP/TCP (interleaved) | `true` |
| `http` | bool | RTSP over HTTP | `true` |
| `websocket` | bool | RTSP over WebSocket | `true` |
| `multicast` | bool | 멀티캐스트 | `false` |
| | | 전송 방식(`udp`~`multicast`)은 하나 이상 켜야 함 | |
| `rtsps` | bool | RTSPS(TLS) | `false` |
| `rtspsPort` | int | 1~65535, HTTP·HTTPS·RTSP·SSH(7.9절) 포트와 달라야 함 | 322 |
| `rtspsListening` | int | 조회 전용. 지금 RTSPS가 듣는 포트(꺼져 있으면 0) | |
| `maxSessions` | int | 1~16 (MK-2625·MK-5655는 1~12). 최대값은 `/capabilities`의 `hardware.rtspMaxSessions`. 넘으면 `400 InvalidArgVal`(`maxSessions: 1..16`). 예전 펌웨어에서 저장한 더 큰 값은 최대값으로 동작 | 16 (MK-2625·MK-5655는 12) |
| `sessionTimeoutSec` | int | 10~3600 | 60 |
| `rtpPortBase` | int | 짝수, 1024~64735 | 22000 |
| `paths` | object | `{"프로파일 토큰": "경로"}`. 기본 프로파일(`Profile_1`~`_3`)만. 경로는 2~64자, `/`로 시작, `/`로 끝나지 않음, `//` 없음, 영문·숫자·`- . _ ~ /`만, 프로파일마다 달라야 함. 빈 값은 기본 경로 `/<토큰>` | `{}` |

일부 OEM 제품은 `requireAuth`가 `true`, `basicAuth`가 `false`로 고정됩니다.

### 2.3 전송 방식

| 방식 | 주소·방법 |
| --- | --- |
| RTP/UDP | `rtsp://<IP>/Profile_1` |
| RTP/TCP (interleaved) | 같은 주소, 클라이언트에서 TCP 선택 |
| RTSP over HTTP | `http://<IP>/Profile_1` (HTTP 터널, 80·443) |
| RTSP over WebSocket | `wss://<IP>/rtsp-over-ws` |
| RTSPS (TLS) | `rtsps://<IP>:322/Profile_1` |
| 멀티캐스트 | 인코더의 `multicast` 그룹 주소·포트·TTL (5.2절) |

### 2.4 오디오·메타데이터

| 항목 | 내용 |
| --- | --- |
| 오디오 | G.711 μ-law(`PCMU`) / A-law(`PCMA`), 8 kHz. 마이크를 켜면 RTSP에 오디오 트랙이 붙음 (5.4절) |
| 양방향 오디오 | ONVIF Profile T backchannel: `DESCRIBE`에 `Require: www.onvif.org/ver20/backchannel` |
| 메타데이터 | `Profile_1`에 `vnd.onvif.metadata` 트랙 — 이벤트, AI 객체 위치 |

### 2.5 스냅샷

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET http://<IP>/snapshot/{프로파일}` | User | JPEG 한 장. HTTP·HTTPS 모두 됨 (ONVIF `GetSnapshotUri`가 주는 주소) |
| `GET /api/v1/media/profiles/{프로파일}/snapshot` | User | 같은 JPEG |

응답 헤더는 `Content-Type: image/jpeg`, `Cache-Control: no-store`입니다. JPEG 스트림(`Profile_3`)의 최신 프레임이며, 해상도는 JPEG 인코더 설정을 따릅니다.

```bash
curl -k --digest -u admin:<비밀번호> -o snap.jpg http://192.168.0.100/snapshot/Profile_1
```

## 3. SD 녹화 재생

SD 카드의 녹화는 **녹화 파일** 목록으로 찾고, HTTP로 받아 재생하거나 내려받습니다. 녹화 파일은 fragmented MP4(H.264/H.265, 오디오 G.711)입니다. RTSP 재생(ONVIF Profile G)은 지원하지 않습니다.

> 녹화 기능이 없는 모델에서는 `/recording...` API가 `404 ActionNotSupported`, SD 카드가 없거나 녹화가 시작되지 않았으면 `503 NotReady`입니다.

### 3.1 녹화 상태

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/recording/status` | User |

응답 (상시 녹화 중):

```json
{
  "recording": {
    "state": "Recording",
    "type": "Continuous",
    "currentId": "1796810643982",
    "codec": "hvc1.1.6.L123.90",
    "error": "",
    "eventUntilMs": 0
  },
  "storage": {
    "state": "Ok",
    "path": "/mnt/sd",
    "totalBytes": 31104958464,
    "freeBytes": 31056994823,
    "spaceKnown": true,
    "recordingBytes": 47963641,
    "count": 3,
    "oldestMs": 1796810583682,
    "newestMs": 1796810669105
  },
  "sdcard": {
    "state": "Mounted",
    "disk": "mmcblk0",
    "device": "mmcblk0p1",
    "fsType": "vfat",
    "sizeBytes": 31104958464,
    "error": "",
    "formattedAtMs": 0,
    "phase": "",
    "progress": 0
  }
}
```

| 필드 | 값 |
| --- | --- |
| `recording.state` | `Disabled`(녹화 꺼짐) / `Idle`(대기) / `Recording` / `Error` |
| `recording.type` | 녹화 중일 때 `Continuous`(상시·스케줄) / `Event`(이벤트·수동) |
| `recording.currentId` | 지금 쓰는 녹화 파일 id |
| `recording.codec` | 지금 파일의 코덱 (RFC 6381) |
| `recording.eventUntilMs` | 이벤트 녹화가 이어지는 시각 (epoch ms) |
| `storage.state` | `Ok` / `Full` / `NotMounted` / `ReadOnly` / `Error` |
| `storage.spaceKnown` | `totalBytes`·`freeBytes`를 쟀는지. 카드를 넣은 직후에는 몇 분 동안 `false`일 수 있으며, 그동안 두 값은 쓰지 말 것 (v0.9.4부터) |
| `storage.count` | 녹화 파일 수 |
| `storage.oldestMs`, `newestMs` | 가장 오래된·최근 녹화 시각 |
| `sdcard.state` | `NoCard` / `Mounted` / `Unformatted` / `Formatting` / `Error` |
| `sdcard.phase`, `progress` | 포맷 진행 단계와 진행률(%) |

### 3.2 녹화 찾기

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/recordings?from=&to=` | User | 기간 안의 녹화 목록 |
| `GET /api/v1/recordings/spans?type=` | User | 녹화가 있는 시간 구간 `[[startMs, endMs], ...]` (1분 안으로 이어진 녹화는 합침) |
| `GET /api/v1/recordings/events?from=&to=` | User | 기간 안에서 이벤트 녹화를 시작한 이벤트 |

| 쿼리 | 값 |
| --- | --- |
| `from`, `to` | epoch 밀리초(`1796803200000`) 또는 ISO 8601 UTC(`2026-12-09T00:00Z`, `2026-12-09T00:00:00Z`, `2026-12-09T00:00:00.000Z`). 생략하면 처음부터·끝까지 |
| `type` | `Continuous` / `Event` / 생략(전부) |

요청 예:

```bash
curl -k --digest -u admin:<비밀번호> 'https://192.168.0.100/api/v1/recordings?from=2026-12-09T00:00Z&to=2026-12-10T00:00Z'
```

`/recordings` 응답:

```json
{
  "available": true,
  "storage": { "state": "Ok", "path": "/mnt/sd", "count": 3, "...": "3.1절과 같음" },
  "recordings": [
    {
      "id": "1796810583682",
      "start": "2026-12-09T10:03:03.682Z", "end": "2026-12-09T10:03:33.826Z",
      "startMs": 1796810583682, "endMs": 1796810613826,
      "type": "Continuous",
      "size": 16961685,
      "recording": false
    },
    {
      "id": "1796810643982",
      "start": "2026-12-09T10:04:03.982Z", "end": "2026-12-09T10:04:29.105Z",
      "startMs": 1796810643982, "endMs": 1796810669105,
      "type": "Continuous",
      "size": 14091584,
      "recording": true
    }
  ]
}
```

| 필드 | 내용 |
| --- | --- |
| `id` | 녹화 파일 id (시작 시각 epoch ms 문자열) |
| `start`, `end` / `startMs`, `endMs` | 시작·끝 시각 |
| `type` | `Continuous`(상시·스케줄) / `Event`(이벤트·수동) |
| `size` | 파일 크기 (바이트) |
| `recording` | `true`이면 지금 기록 중인 파일 (`end`는 계속 늘어남) |

`/recordings/spans` 응답:

```json
[[1796810583682, 1796810669105]]
```

`/recordings/events` 응답:

```json
[
  { "ms": 1796812000123, "topic": "tns1:RuleEngine/CellMotionDetector/Motion", "source": "VideoSourceConfig_0" }
]
```

### 3.3 재생과 다운로드

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/recordings/{id}/media?t=<ms>` | User | 재생용 스트림 (아래) |
| `GET /api/v1/recordings/{id}/download` | User | 파일 전체를 MP4로 내려받기 (`Content-Disposition: attachment`) |
| `DELETE /api/v1/recordings/{id}` | Operator | 녹화 삭제. 응답 `{}` |

`media`는 MP4 초기화 세그먼트 다음에, 녹화 시작부터 `t` 밀리초 지점을 포함한 조각(GOP)부터 보냅니다. `t`를 생략하면 처음부터입니다. 기록 중인 파일은 기록이 끝날 때까지 이어서 보냅니다.

응답 헤더 예 (`t=10000`):

```
HTTP/1.1 200 OK
Content-Type: video/mp4
X-Codec: hvc1.1.6.L123.90
X-Start-Ms: 1796810583682
X-Offset-Ms: 9043
Cache-Control: no-store
```

| 헤더 | 내용 |
| --- | --- |
| `X-Codec` | 코덱 문자열 (RFC 6381, 예: `avc1.640033`, `hvc1.1.6.L123.90`). 브라우저 MSE `addSourceBuffer('video/mp4; codecs="..."')`에 그대로 씀 |
| `X-Start-Ms` | 녹화 파일 시작 시각 (epoch ms) |
| `X-Offset-Ms` | 보내는 첫 조각의 시작 위치 (녹화 시작부터 ms). `t`보다 조금 앞일 수 있음 |

받은 데이터는 그대로 브라우저 Media Source Extensions에 넣거나, 파일로 저장해 일반 플레이어(VLC 등)로 재생할 수 있습니다.

```bash
curl -k --digest -u admin:<비밀번호> -o rec.mp4 https://192.168.0.100/api/v1/recordings/1796810583682/download
```

### 3.4 녹화 설정

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/recording/configuration` | User |
| `PUT` / `PATCH /api/v1/recording/configuration` | Operator |

응답:

```json
{
  "enabled": false,
  "mode": "Event",
  "sourceProfile": "Profile_1",
  "triggerFilter": "tns1:RuleEngine/CellMotionDetector/Motion|tns1:Device/Trigger/DigitalInput",
  "postEventSec": 10,
  "schedule": "",
  "segmentSec": 300,
  "overwrite": true,
  "recordAudio": true,
  "storagePath": "/mnt/sd"
}
```

요청 예 (상시 녹화 켜기):

```json
{ "enabled": true, "mode": "Always" }
```

| 필드 | 형식 | 값 범위 | 기본값 |
| --- | --- | --- | --- |
| `enabled` | bool | 녹화 켜기 | `false` |
| `mode` | string | `Always`(상시) / `Schedule`(스케줄) / `Event`(이벤트) | `Event` |
| `sourceProfile` | string | `Profile_1` / `Profile_2` (JPEG 프로파일은 녹화 불가) | `Profile_1` |
| `triggerFilter` | string | 이벤트 녹화를 시작할 이벤트 토픽, `\|`로 구분 (6.2절 토픽 목록) | 모션 \| 디지털 입력 |
| `postEventSec` | int | 0~600 (이벤트가 끝난 뒤 더 녹화할 초) | 10 |
| `schedule` | string | 빈 값(모든 시간) 또는 `0`/`1` 168글자. 일요일 0시부터 한 시간에 한 글자, `1`=녹화 (장치 시간대 기준) | `""` |
| `segmentSec` | int | 30~3600 (파일 하나의 길이) | 300 |
| `overwrite` | bool | `true`: 가득 차면 오래된 녹화부터 지움 / `false`: 녹화 정지 | `true` |
| `recordAudio` | bool | 마이크가 켜져 있으면 소리도 녹화 | `true` |
| `storagePath` | string | 저장 경로. 바꾸지 마십시오 | `/mnt/sd` |

`schedule` 예 — 평일(월~금) 9시~18시만 녹화:

```python
day = "0" * 9 + "1" * 9 + "0" * 6      # 0~8시 0, 9~17시 1, 18~23시 0
schedule = "0" * 24 + day * 5 + "0" * 24  # 일, 월~금, 토
```

### 3.5 SD 카드 포맷

| 요청 | 권한 |
| --- | --- |
| `POST /api/v1/recording/sdcard/format` | Administrator |

본문은 없습니다. 응답은 `{"started": true}`이고, 포맷은 뒤에서 진행되며 `/recording/status`의 `sdcard.state`가 `Formatting`에서 `Mounted`로 바뀌면 끝납니다. **모든 녹화가 지워집니다.**

## 4. 장치·사용자

### 4.1 세션·비밀번호·기능

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/session` | User | 로그인한 사용자 |
| `POST /api/v1/session/signin` | User | 로그인 기록 (감사기록에 "Web sign-in" 남김). 응답 `{}` |
| `PUT /api/v1/session/password` | User | 내 비밀번호 변경 |
| `GET /api/v1/capabilities` | User | 모델이 지원하는 기능 |

`/session` 응답:

```json
{ "username": "admin", "userLevel": "Administrator", "superAdmin": true, "mustChangePassword": false }
```

`PUT /session/password` 요청 (응답 `{}`):

```json
{ "currentPassword": "<현재 비밀번호>", "newPassword": "<새 비밀번호>" }
```

비밀번호가 바뀌면 이 계정으로 연결된 실시간 영상·이벤트 연결은 다시 인증해야 합니다.

`/capabilities` 응답:

```json
{
  "model": "MK-5535",
  "deviceName": "MK-E5535",
  "brand": { "manufacturer": "MARKIN", "modelName": "MK-E-CAM_V100 MK-E5535" },
  "onvifProfiles": ["S", "T", "M"],
  "hardware": {
    "audioIn": true, "audioOut": true,
    "digitalInputs": 1, "relayOutputs": 1,
    "leds": ["LED1", "LED2", "LINK"], "irCut": true, "irLed": true, "dayNightExtern": true, "rtspMaxSessions": 16,
    "lens": { "type": "mfz", "zoom": true, "focus": true, "iris": true, "modules": true, "moduleName": "YTOT YT30028 (2.7~13.5mm)" },
    "ptz": { "pan": false, "tilt": false, "zoom": true, "presets": 64 }
  },
  "menu": { "ai": true, "ddns": true, "deviceio": true, "dot1x": true, "mqtt": true, "ptz": true, "qrng": false, "recording": true },
  "software": { "forcePasswordChange": false, "onvifAuthOption": true, "onvifWsSecurity": true, "rtspAuthOption": true, "rtspBasicAuth": true },
  "video": {
    "sensorResolution": { "width": 2592, "height": 1944 },
    "fps": [30.0, 25.0, 20.0, 15.0, 10.0, 5.0, 1.0],
    "streams": [
      { "encodings": ["H264", "H265", "JPEG"], "maxFps": 30.0, "bitrateKbps": { "min": 64, "max": 16384 }, "govLength": { "min": 1, "max": 120 },
        "resolutions": [ { "width": 2592, "height": 1944 }, { "width": 2560, "height": 1440 }, "… 320×240까지 16개" ] },
      "… 스트림 2·3도 같은 형식"
    ]
  }
}
```

`menu`가 `false`인 기능의 API는 그 모델에서 쓸 수 없습니다(`404 ActionNotSupported`).

- `model`은 모델 id(`MK-5535`)로, 펌웨어 파일·백업 파일과 맞출 때 씁니다. `brand.modelName`은 제품 모델명(`<제품명> <하드웨어 모델명>`)입니다.
- `hardware.rtspMaxSessions`는 RTSP 최대 동시 세션(2.2 `maxSessions`)의 최대값입니다(v0.9.4부터 나오며, 16은 v0.9.6부터. MK-2625·MK-5655는 12).
- `hardware.leds`는 있는 전면 LED의 이름입니다(6.8절, v0.9.8-aa9c657부터).
- AI 분석이 없는 모델(MK-2625·MK-5655)은 `menu.ai`가 `false`입니다.
- `deviceName`은 웹 화면 왼쪽 위에 표시하는 장치 이름입니다(4.2의 `name`, v0.9.0부터).
- `video.fps`와 `video.streams[].maxFps`는 지금 시스템 주파수(5.3 `sysFreq`) 기준입니다(v0.9.1부터). 50Hz이면 30 → 25, 60 → 50으로 바뀝니다.

### 4.2 장치 정보

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/info` | User |
| `PUT /api/v1/device/info` | Administrator |

응답:

```json
{
  "manufacturer": "MARKIN",
  "model": "MK-E-CAM_V100 MK-E5535",
  "name": "MK-E5535",
  "productName": "MK-E-CAM_V100",
  "productModel": "MK-E-CAM_V100 MK-E5535",
  "hardwareId": "MK-E5535",
  "firmwareVersion": "0.9.8-5eae135",
  "firmwareHash": "91ecdbed4a44...(16진수 128자)",
  "serialNumber": "92e4bb90-62ab-4347-....-............",
  "macAddress": "18:66:96:xx:xx:xx",
  "ipAddress": "192.168.0.100",
  "onvifVersion": "26.06"
}
```

요청 예 (장치 이름 변경, 응답 `{}`):

```json
{ "name": "1F-Lobby" }
```

| 필드 | 값 범위 |
| --- | --- |
| `name` | 앞뒤 공백 제거 후 64바이트 이하, 제어 문자 금지. 빈 값이면 하드웨어 모델명(`MK-E5535`)으로 돌아감. ONVIF 장치 이름(name scope)과 같고, 웹 로그인 화면 위(OEM 로그인 화면 문구가 없을 때)와 화면 왼쪽 위에 표시됨 |

응답 필드 (v0.9.0):

| 필드 | 내용 |
| --- | --- |
| `model`, `productModel` | 제품 모델명 `<제품명> <하드웨어 모델명>`. ONVIF 장치 검색의 hardware scope와 같음 |
| `productName` | 제품명. 모든 모델 `MK-E-CAM_V100` (OEM 프로파일로 바꿀 수 있음) |
| `hardwareId` | 하드웨어 모델명 `MK-E<모델 번호>`. ONVIF `HardwareId`와 같고, v0.9.8-aa9c657부터 `Model`과도 같음 |
| `firmwareVersion` | `<major>.<minor>.<patch>-<커밋 7자리>`. v0.9.0부터 앞에 `v`가 없음(웹은 붙여서 표시). 이전 펌웨어는 `v0.8.0-ef3aba7`처럼 `v`가 붙음 |
| `firmwareHash` | 지금 펌웨어를 설치한 패키지 파일(`.mkfw`) 전체의 SHA-512. 배포한 `.sha512` 값과 같음(v0.9.5부터, 이전은 앱 이미지의 SHA-512). 패키지로 설치한 기록이 없는 장비(flash writer로 구운 장비, 이전 세대(icm) 펌웨어에서 전환한 장비, NFS로 실행하는 개발용 장비)는 빈 값 |

### 4.3 사용자 관리

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/device/users` | Administrator | 사용자 목록 (비밀번호는 오지 않음) |
| `POST /api/v1/device/users` | Administrator | 추가 |
| `PUT /api/v1/device/users/{이름}` | Administrator | 이름·권한·비밀번호 변경 (보낸 필드만) |
| `DELETE /api/v1/device/users/{이름}` | Administrator | 삭제 |

`GET` 응답:

```json
[
  { "username": "admin", "userLevel": "Administrator", "superAdmin": true, "mustChangePassword": false },
  { "username": "viewer1", "userLevel": "User", "superAdmin": false, "mustChangePassword": false }
]
```

`POST` 요청 (응답 `{}`):

```json
{ "username": "viewer1", "password": "<비밀번호>", "userLevel": "User" }
```

`PUT` 요청 예 (권한만 변경):

```json
{ "userLevel": "Operator" }
```

비밀번호 규칙에 맞지 않으면:

```json
{ "error": { "code": "PasswordTooWeak", "message": "PasswordTooWeak: length,charset" } }
```

| 필드 | 값 범위 |
| --- | --- |
| `username` | 5~32자, 영문·숫자·`. _ @ -`. 다른 사용자와 겹치면 안 됨 (`UsernameClash`) |
| `password` | 9~16자. 숫자·대문자·소문자·특수문자 각 1개 이상. 아이디와 같으면 안 됨. 같은 글자 3번 이상 연속 금지. 키보드 순서 4글자(`1234`, `qwer`, `asdf`, `zxcv` 등, 역순 포함) 금지. 현재·직전 비밀번호 재사용 금지 |
| `userLevel` | `Administrator` / `Operator` / `User`. `POST`에서 생략하면 `User` |

`PasswordTooWeak` 메시지의 이유: `length`(길이), `charset`(문자 종류), `sameAsUser`, `repeat`(반복), `sequence`(키보드 순서), `reuse`(재사용)

| 규칙 | 내용 |
| --- | --- |
| 최대 사용자 수 | 10명 (`TooManyUsers`) |
| 기본 관리자(`superAdmin`) | 삭제·이름 변경·권한 낮추기 불가. 비밀번호는 본인만 변경 |
| 마지막 관리자 | 삭제하거나 권한을 낮출 수 없음 |
| 자기 자신 | 삭제 불가 |

> ⚠️ `userLevel`은 표의 세 값 중 하나를 정확히 보내십시오. 철자가 틀린 값은 현재 펌웨어에서 오류 없이 `Administrator`로 저장됩니다.

### 4.4 로그인 보안

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/login-security` | User |
| `PUT` / `PATCH /api/v1/device/login-security` | Administrator |

응답:

```json
{ "autoLogout": false, "autoLogoutMin": 10, "autoLogoutExceptLive": false, "lockout": false, "maxFailures": 5, "lockMin": 5 }
```

| 필드 | 형식 | 값 범위 | 기본값 |
| --- | --- | --- | --- |
| `autoLogout` | bool | 웹 화면 자동 로그아웃 | `false` |
| `autoLogoutMin` | int | 5~1440 (분) | 10 |
| `autoLogoutExceptLive` | bool | 라이브 화면에서는 자동 로그아웃 안 함 | `false` |
| `lockout` | bool | 로그인 실패가 이어지면 계정을 잠시 막음 | `false` |
| `maxFailures` | int | 5~20 (연속 실패 횟수) | 5 |
| `lockMin` | int | 5~1440 (막는 시간, 분) | 5 |

범위를 벗어나면 `400 {"error":{"code":"InvalidArgVal","message":"maxFailures: 5..20"}}`처럼 응답합니다.

- 잠금은 웹 API만 해당합니다(ONVIF·RTSP·장치 검색은 아님).
- 장치 검색 툴(mInstaller)이 보내는 요청(스냅샷, 로그, 재부팅 등)은 User-Agent에 장치 검색 공유 키로 만든 서명(`mk-installer/<64 hex>`)이 붙습니다. 서명이 맞는 요청의 로그인 실패는 횟수에 들어가지 않고, 잠금으로 거부되지 않으며, 감사기록에도 남지 않습니다. 서명 방법은 [M 프로토콜 5.1절](../../protocol/m/#51-인스톨러의-httprtsp-요청-서명)을 봅니다.

### 4.5 ONVIF 설정

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/onvif-settings` | Administrator |
| `PUT` / `PATCH /api/v1/device/onvif-settings` | Administrator |

응답:

```json
{ "enabled": true, "requireAuth": true, "wsSecurity": true, "httpDigest": true, "timeToleranceSec": 0, "maxClients": 16, "maxSubscriptions": 10, "subscriptionMaxSec": 600 }
```

| 필드 | 형식 | 값 범위 | 기본값 |
| --- | --- | --- | --- |
| `enabled` | bool | ONVIF 서비스 켜기 | `true` |
| `requireAuth` | bool | 인증 요구. `true`이면 `wsSecurity`나 `httpDigest` 중 하나는 켜야 함 | `true` |
| `wsSecurity` | bool | WS-UsernameToken 인증 | `true` |
| `httpDigest` | bool | HTTP Digest 인증 | `true` |
| `timeToleranceSec` | int | 0~86400. WS-UsernameToken 시각 오차 허용(초), 0은 검사 안 함 | 0 |
| `maxClients` | int | 2~64 (재시작 후 적용) | 16 |
| `maxSubscriptions` | int | 1~100 (이벤트 구독 수) | 10 |
| `subscriptionMaxSec` | int | 60~86400 (구독 최대 유지 시간) | 600 |

## 5. 영상 설정

### 5.1 프로파일

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/media/profiles` | User | 프로파일 목록 |
| `GET /api/v1/media/profiles/{프로파일}` | User | 프로파일 하나 |
| `POST /api/v1/media/profiles` | Operator | 프로파일 추가 (모두 8개까지) |
| `DELETE /api/v1/media/profiles/{프로파일}` | Operator | 추가한 프로파일 삭제 |

응답 (`Profile_1`):

```json
{
  "token": "Profile_1",
  "name": "Profile1",
  "fixed": true,
  "configurations": {
    "videoSource": "VideoSourceConfig_0",
    "videoEncoder": "VideoEncoderConfig_0",
    "audioSource": "AudioSourceConfig_0",
    "audioEncoder": "AudioEncoderConfig_0",
    "audioOutput": "AudioOutputConfig_0",
    "audioDecoder": "AudioDecoderConfig_0",
    "ptz": "PTZConfig_0",
    "analytics": "VideoAnalytics_0",
    "metadata": "MetadataConfig_0"
  }
}
```

`fixed: true`인 기본 프로파일 3개는 지울 수 없습니다. ONVIF 클라이언트가 만든 프로파일도 목록에 나옵니다.

프로파일 추가 요청 예 (웹의 설정 › 영상 › 스트림 '추가된 프로파일'과 같음. 응답은 만든 프로파일):

```json
{ "name": "Rec4NVR",
  "configurations": { "videoSource": "VideoSourceConfig_0", "videoEncoder": "VideoEncoderConfig_0",
                      "audioSource": "AudioSourceConfig_0", "audioEncoder": "AudioEncoderConfig_0", "metadata": "MetadataConfig_0" } }
```

- 토큰은 장비가 `Profile_4`처럼 빈 번호로 정합니다. `configurations`에 없는 구성은 비어 있습니다(웹은 고른 스트림의 기본 프로파일 구성을 그대로 넣음).
- 추가한 프로파일의 RTSP 주소는 `rtsp://<IP>/<이름>`입니다(v0.9.0부터, `/<토큰>`도 받음). 이름에 경로로 쓸 수 없는 글자가 있거나 다른 스트림 주소와 겹치면 `/<토큰>`만 씁니다. 실제 주소는 `GET /api/v1/media/profiles/{프로파일}/stream`의 `rtspPath`로 확인하십시오.
- 장치에 없는 스트림을 쓰는 추가 프로파일(다른 모델의 OEM 파일에서 온 것 등)은 시작할 때 지워집니다.

### 5.2 영상 인코더

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/media/video-encoders` | User | 인코더 목록 |
| `GET /api/v1/media/video-encoders/{토큰}` | User | 인코더 하나 |
| `PUT /api/v1/media/video-encoders/{토큰}` | Operator | 변경. **보낸 필드만 바뀜** |
| `GET /api/v1/media/video-encoders/{토큰}/options` | User | 고를 수 있는 값 |
| `GET /api/v1/media/stream-stats` | User | 스트림별 누적 프레임·바이트 |

인코더 토큰: `VideoEncoderConfig_0`(메인), `VideoEncoderConfig_1`(서브), `VideoEncoderConfig_2`(JPEG)

`GET` 응답:

```json
{
  "token": "VideoEncoderConfig_0",
  "name": "VideoEncoderConfig_0",
  "encoding": "H264",
  "resolution": { "width": 2592, "height": 1944 },
  "rateControl": { "frameRateLimit": 30.0, "bitrateLimit": 6144, "constantBitRate": false },
  "govLength": 30,
  "profile": "High",
  "quality": 5.0,
  "guaranteedFrameRate": false,
  "smartBackground": true,
  "multicast": { "address": { "type": "IPv4", "address": "" }, "port": 0, "ttl": 1, "autoStart": false },
  "useCount": 1
}
```

`PUT` 요청 예 (H.265, 4 Mbps로, 응답 `{}`):

```json
{ "encoding": "H265", "profile": "Main", "rateControl": { "bitrateLimit": 4096 } }
```

`options` 응답 (`VideoEncoderConfig_0`, 코덱마다 하나. 모든 스트림이 `H264`·`H265`·`JPEG` 셋을 줍니다):

```json
[
  {
    "encoding": "H264",
    "resolutionsAvailable": [ { "width": 2592, "height": 1944 }, { "width": 2560, "height": 1440 }, "… 320×240까지 16개" ],
    "frameRatesSupported": [30.0, 25.0, 20.0, 15.0, 10.0, 5.0, 1.0],
    "bitrateRange": { "min": 64, "max": 16384 },
    "govLengthRange": { "min": 1, "max": 120 },
    "qualityRange": { "min": 0.0, "max": 10.0 },
    "profilesSupported": ["Baseline", "Main", "High"],
    "constantBitRateSupported": true,
    "guaranteedFrameRateSupported": false
  },
  { "encoding": "H265", "profilesSupported": ["Main"], "...": "나머지는 H264와 같음" },
  { "encoding": "JPEG", "profilesSupported": [], "...": "해상도·프레임레이트·비트레이트는 H264와 같음" }
]
```

필드 값 범위 (MK-5535 기준. 다른 모델은 `options`로 확인하십시오):

| 필드 | 메인 (`_0`) | 서브 (`_1`) | JPEG (`_2`) |
| --- | --- | --- | --- |
| `encoding` | `H264` / `H265` / `JPEG` | 같음 | 같음 |
| `resolution` | 2592×1944, 2560×1440, 2304×1296, 2048×1536, 1920×1200, 1920×1080, 1600×1200, 1280×960, 1280×720, 1024×768, 800×600, 704×576, 640×480, 640×360, 352×288, 320×240 | 메인과 같음 | 메인과 같음 |
| `rateControl.frameRateLimit` | 30, 25, 20, 15, 10, 5, 1 (MK-2525·MK-2625·MK-2532·MK-3590은 60도) | 같음 | 같음 |
| `rateControl.bitrateLimit` (kbps) | 64~16384 | 같음 | 같음 |
| `rateControl.constantBitRate` | `true` CBR / `false` VBR | 같음 | 같음 |
| `govLength` | 1~120 (JPEG는 쓰지 않음) | 같음 | 같음 |
| `profile` | H.264 `Baseline` / `Main` / `High`, H.265 `Main` (JPEG는 없음) | 같음 | 같음 |
| `smartBackground` | bool. 움직임이 없는 배경을 매 프레임 다시 압축하지 않음 (JPEG는 쓰지 않음, ONVIF에 없는 항목, v0.9.4부터). 기본 `true` | 같음 | 같음 |
| `quality` | 0~10 (VBR 화질, 클수록 좋음). 기본 H264·H265 5, JPEG 7 | 같음 | 같음 |
| 기본값 | H264 2592×1944 30fps 6144kbps | H264 640×480 30fps 1024kbps | JPEG 640×480 15fps 2048kbps |
| `multicast.address.address` | 224.0.0.0~239.255.255.255 (IPv4) | 같음 | 같음 |
| `multicast.port` | 짝수, 1024~65534 (0은 사용 안 함) | 같음 | 같음 |
| `multicast.ttl` | 1~255 | 같음 | 같음 |
| `multicast.autoStart` | 장치가 켜지면 멀티캐스트 송출 시작 | 같음 | 같음 |

`resolution`은 목록의 값과 정확히 같아야 합니다. `token`, `name`, `useCount`는 바꿀 수 없습니다.

- 다른 모델의 해상도 목록은 [사용자 설명서 4.8.1](../#481-스트림)을 보십시오. MK-2625 / MK-5655는 서브·JPEG 스트림(`_1`, `_2`)이 704×576 이하입니다.
- 세 스트림은 칩의 인코더 하나를 나눠 씁니다. 세 스트림의 화소율 합(가로×세로×fps)은 약 220M 화소/s 이하여야 하고, JPEG는 한 번에 한 스트림만 쓸 수 있습니다. MK-8515는 약 260M 화소/s이고 JPEG는 더하지 않습니다. `options`는 이 제한과 관계없이 그 스트림이 받는 값을 모두 주고, `PUT`에서 검사합니다. 넘으면 `400 {"error":{"code":"ConfigModify","message":"encoder load 123% of the chip's capacity"}}`, JPEG 스트림이 둘이 되면 `message`가 `at most 1 JPEG stream(s) at once`입니다.

`stream-stats` 응답:

```json
{
  "monotonicMs": 6743777390,
  "streams": [
    { "token": "VideoEncoderConfig_0", "active": true, "codec": "H264", "width": 2592, "height": 1944, "frames": 276, "keyFrames": 10, "bytes": 7834010, "readers": 0 },
    { "token": "VideoEncoderConfig_1", "active": true, "codec": "H264", "width": 640, "height": 480, "frames": 277, "keyFrames": 10, "bytes": 1310072, "readers": 0 },
    { "token": "VideoEncoderConfig_2", "active": true, "codec": "JPEG", "width": 640, "height": 480, "frames": 139, "keyFrames": 139, "bytes": 1442077, "readers": 0 }
  ]
}
```

값은 누적값입니다. 두 번 조회해 차이를 `monotonicMs` 차이로 나누면 FPS·비트레이트가 됩니다. `readers`는 그 스트림을 받고 있는 연결 수입니다. 최근 2초 간격 FPS·kbps는 `/system/status/history`(8절)에도 있습니다.

### 5.3 영상 소스 (회전·미러)

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/media/video-sources` | User |
| `PUT /api/v1/media/video-sources/{토큰}` | Operator |

응답:

```json
[
  {
    "token": "VideoSourceConfig_0",
    "name": "VideoSourceConfig",
    "sourceToken": "VideoSource_0",
    "bounds": { "x": 0, "y": 0, "width": 2592, "height": 1944 },
    "rotate": { "mode": "OFF", "degree": 0 },
    "mirror": false,
    "sysFreq": 60,
    "useCount": 3
  }
]
```

`PUT`에는 `GET`으로 받은 항목 하나를 고쳐 그대로 보내십시오 (`sourceToken`을 빼면 `400 sourceToken is fixed`).

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `rotate.mode` | `OFF` / `ON` / `AUTO` | `OFF` |
| `rotate.degree` | `mode`가 `ON`일 때 `0`, `90`(시계 방향, 세로 영상) 또는 `180`. 90°는 H.264/H.265 스트림만 돌아가고 JPEG 스트림은 가로 그대로 나감. 90°일 때 스트림 해상도는 돌아간 크기(예 1080×1920)로 보임 | 0 |
| `mirror` | `true` 좌우 반전 | `false` |
| `sysFreq` | 시스템 주파수 `60`(센서 30/60fps) 또는 `50`(25/50fps). 첫 영상 소스만 적용. 바꾸면 스트림 프레임레이트를 새 범위로 옮기고(30 ↔ 25, 60 ↔ 50, 최대값 초과는 최대값) GOP가 1초였으면 함께 바꾼 뒤 스트림을 다시 시작함. v0.9.1부터 | `60` |
| `sourceToken`, `bounds` | 바꿀 수 없음 | |

### 5.4 오디오

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/media/audio` | User |
| `PUT /api/v1/media/audio` | Operator |
| `POST /api/v1/media/audio/test-tone` | Operator (스피커로 시험음) |

응답:

```json
{
  "hasInput": true, "hasOutput": true,
  "encoderToken": "AudioEncoderConfig_0",
  "encoding": "PCMU",
  "inputEnabled": true, "inputGain": 50,
  "outputEnabled": true, "outputLevel": 50,
  "stats": { "inputFrames": 1894, "inputPeakDb": -46.0, "inputRmsDb": -61.5, "outputFrames": 0, "outputBytes": 0, "outputDropped": 0, "outputError": "" }
}
```

요청 예 (응답 `{}`):

```json
{ "encoding": "PCMA", "inputEnabled": true, "inputGain": 70, "outputEnabled": true, "outputLevel": 60 }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `encoding` | `PCMU`(G.711 μ-law) / `PCMA`(G.711 A-law) | `PCMU` |
| `inputEnabled` | 마이크 켜기 (RTSP·녹화에 소리) | `true` |
| `inputGain` | 0~100 (마이크 감도) | 50 |
| `outputEnabled` | 스피커 켜기 (양방향 오디오) | `true` |
| `outputLevel` | 0~100 (스피커 볼륨) | 50 |
| `hasInput`, `hasOutput`, `stats` | 조회 전용 | |

오디오 감지(6.6)는 `inputEnabled`, 오디오 파일 재생(6.7)은 `outputEnabled`가 켜져 있어야 동작합니다.

### 5.5 영상 조정 (ISP)

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/imaging/settings` | User | 현재 설정 |
| `PUT` / `PATCH /api/v1/imaging/settings` | Operator | 변경 |
| `GET /api/v1/imaging/options` | User | 범위와 지원 여부 |
| `GET /api/v1/imaging/defaults` | User | 공장 기본값 (형식은 `settings`와 같음) |
| `GET /api/v1/imaging/status` | User | 포커스 위치, 현재 노출 |
| `POST /api/v1/imaging/focus` | Operator | 포커스 동작 |
| `POST /api/v1/imaging/lens/init` | Operator | 줌·포커스 모터 초기화 |
| `GET /api/v1/imaging/lens/focus-limit` | Operator | 포커스 한계 (v0.9.8-aa9c657부터) |
| `PUT /api/v1/imaging/lens/focus-limit` | Administrator | 포커스 한계 변경 |

`settings` 응답 (ONVIF 항목, `ext`는 아래 표):

```json
{
  "brightness": 100.0,
  "contrast": 64.0,
  "colorSaturation": 180.0,
  "sharpness": 128.0,
  "irCutFilter": "AUTO",
  "irCutFilterAutoAdjustment": { "boundaryType": "Common", "boundaryOffset": 0.0, "responseTime": "PT5S" },
  "exposure": {
    "mode": "AUTO", "priority": "LowNoise",
    "exposureTime": 33333.0, "minExposureTime": 33.3, "maxExposureTime": 33333.0,
    "gain": 0.0, "minGain": 0.0, "maxGain": 255.0,
    "iris": 0.0, "minIris": -20.0, "maxIris": 0.0
  },
  "whiteBalance": { "mode": "AUTO", "crGain": 0.0, "cbGain": 0.0 },
  "backlightCompensation": { "mode": "OFF", "level": 0.0 },
  "wideDynamicRange": { "mode": "OFF", "level": 50.0 },
  "defogging": { "mode": "OFF", "level": 0.0 },
  "noiseReduction": { "level": 0.04 },
  "focus": { "autoFocusMode": "MANUAL", "afMode": "OnceAfterMove", "defaultSpeed": 0.0, "nearLimit": 0.0, "farLimit": 0.0 },
  "ext": { "agcTarget": 60, "slowShutter": 0, "irLed": 2, "...": "아래 표" }
}
```

`PATCH` 요청 예 (밝기·WDR):

```json
{ "brightness": 120, "wideDynamicRange": { "mode": "ON", "level": 50 } }
```

`options` 응답:

```json
{
  "brightness": { "min": 0.0, "max": 255.0 },
  "contrast": { "min": 0.0, "max": 255.0 },
  "colorSaturation": { "min": 0.0, "max": 255.0 },
  "sharpness": { "min": 0.0, "max": 255.0 },
  "irCutFilterModes": ["ON", "OFF", "AUTO"],
  "wdr": true,
  "lineHdr": false,
  "agcRange": true,
  "agcMax": 240,
  "shpBand": true,
  "focus": true,
  "iris": true
}
```

`lineHdr`는 WDR이 켜진 상태에서 라인 HDR을 고를 수 있는 센서(MK-2532)일 때 `true`입니다(v0.9.1부터). `false`이면 `ext.wdrMode` 1은 거부됩니다.

| `options` 필드 (v0.9.2) | 내용 |
| --- | --- |
| `agcRange` | 센서의 게인 위치 최대값을 알아 채도·밝기 구간(`ext.lowAgc*`, `lowSat*`, `lowBrt*`)을 쓸 수 있으면 `true` (현재 모든 모델) |
| `agcMax` | 센서의 자동 노출 최대 게인(AGC 코드). 저조도 구간 %를 게인 값으로 바꿀 때 씀: 게인 = % × `agcMax` / 100. IMX335 240, SC235 260, IMX900 572, IMX832 291, SC535 247 |
| `shpBand` | 영상 처리부가 구간별 샤프니스(`ext.shpBigMid` 등)를 지원하면 `true` (현재 모든 모델). `false`이면 그 값은 저장만 되고 중간·최대 지점 선명도는 50 / 0 %, 0 / 0 %로 고정 |

v0.9.1까지 있던 `options.lowlight`는 없어졌습니다.

ONVIF 항목:

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `brightness`, `contrast`, `sharpness` | 0~255 | 100 / 64 / 128 |
| `colorSaturation` | 0~255. v0.9.6부터 저장만 되고 영상에는 쓰지 않음. 색의 진하기는 `ext.awbGainR`·`awbGainG`·`awbGainB`로 조정 | 180 (MK-2525·MK-2625 140, MK-2532 128) |
| `irCutFilter` | `ON`(주간) / `OFF`(야간) / `AUTO`. IR 컷 필터가 없는 모델은 `ON`만 | `AUTO` |
| `irCutFilterAutoAdjustment.responseTime` | 전환 지연 xs:duration, 0~30초 | `PT5S` |
| `exposure.mode` | `AUTO` / `MANUAL` | `AUTO` |
| `exposure.priority` | `LowNoise` / `FrameRate` | `LowNoise` |
| `exposure.exposureTime`, `minExposureTime`, `maxExposureTime` | µs. `min ≤ max` | 10 / 33333 |
| `exposure.gain`, `minGain`, `maxGain` | 0~255 | 0 / 0 / 255 |
| `whiteBalance.mode` | `AUTO` / `MANUAL` | `AUTO` |
| `whiteBalance.crGain`, `cbGain` | 0~255 (`MANUAL`일 때) | 0 |
| `backlightCompensation.mode` | `OFF` / `ON` | `OFF` |
| `wideDynamicRange.mode` | `OFF` / `ON`. `options.wdr`가 `false`인 센서는 `OFF`만 | `OFF` |
| `wideDynamicRange.level` | 0~100 (3단계로 적용) | 50 |
| `defogging.mode` | `OFF` / `ON` / `AUTO` | `OFF` |
| `defogging.level` | 0~1 (3단계로 적용) | 0 |
| `noiseReduction.level` | 0~1. `ext.nr3d` / 255와 같음 | 0.04 (MK-2525·MK-2625 0.196) |
| `focus.autoFocusMode` | `AUTO` / `MANUAL` | `MANUAL` |
| `focus.defaultSpeed` | 0~1 (AF 속도) | 1 |

`ext` (제조사 확장, 웹 **영상 조정** 화면의 세부 항목). 정수 값이며, 범위를 벗어나면 `400 ext.<이름>`입니다. 기본값은 MK-5535의 공장 기본값(`GET /imaging/defaults`)이고, 모델마다 다를 수 있습니다. 괄호 안은 영상 처리부 파라미터 이름(웹에서 값에 마우스를 올리면 보이는 이름)입니다. 항목별 효과와 조정 방법은 [화질 튜닝 가이드](../tuning/)를 보십시오.

| 필드 | 범위 | 기본값 | 내용 |
| --- | --- | --- | --- |
| `antiFlicker` | bool | `false` | 플리커 방지 셔터 (웹 셔터 모드 '플리커 방지', ESHT 2) |
| `slowShutter` | 0~3 | 0 | 저속 셔터(DSS): 0 끔, 1 x2, 2 x4, 3 x8 (EDSS) |
| `deblur` | 0~1 | 0 | 1이면 셔터를 1/250보다 느리게 하기 전에 게인부터 올림 (ESHD) |
| `dcIris` | 0~1 | 0 | DC 아이리스: 0 ELC(열어 둠), 1 ALC(아이리스로 조절) (EION) |
| `antiSat` / `antiSatLevel` | 0~1 / 0~20 | 0 / 10 | 스팟 포화 억제와 강도 (ESON / ESWT) |
| `wdrMode` / `wdrLine` | 0~1 | 0 / 0 | WDR 방식(0 FRAME WDR, 1 LINE HDR)과 LINE HDR 프레임 수(0 2프레임, 1 3프레임). 1은 `options.lineHdr`가 `true`인 센서(MK-2532)만 받고 바로 적용됨. 다른 모델은 FRAME WDR (WMOD / WLMD) |
| `wdrBrightness` | 0~255 | 64 | WDR 전체 밝기 (WBTD) |
| `wdrDarkTarget` / `wdrMidTarget` / `wdrBrightTarget` | 0~511 / 0~255 / 0~511 | 142 / 90 / 255 | WDR 어두운·중간·밝은 영역 목표 (WBTL / WBTM / WBTS) |
| `wdrNightDark` | 0~100 | 56 | 야간 어두운 영역 목표, 주간 대비 % (WBTN) |
| `wdrGamma` | 0~8 | 7 | WDR 감마: 0~6 = 0.45~0.75(0.05 단위), 7 적응형, 8 기본 (WGMM) |
| `wdrGammaDay` / `wdrGammaNight` | 0~6 | 2 / 2 | 적응형 WDR 감마의 주간·야간 값 (WGMD / WGMN) |
| `wdrAgcMode` / `wdrAgcOffset` | 0~1 / 0~255 | 1 / 150 | WDR 게인 오프셋 대상(0 모든 채널, 1 장노출 채널만)과 크기(0.1 dB) (WAOM / WAOF) |
| `hlc` / `hlcLevel` / `hlcColor` | 0~1 / 0~20 / 0~8 | 0 / 18 / 7 | 강한 빛 마스크(HLC), 임계값, 색(흰·노랑·청록·초록·자홍·빨강·파랑·검정·사용자) (BLHO / BLHT / BLHC) |
| `awbExtended` | bool | `false` | 자동 화이트밸런스 확장 범위 (웹 '자동 (확장 범위)', WBMD 1) |
| `awbGainR` / `awbGainG` / `awbGainB` | 0~255 | 180 (MK-2532 128) | 자동 화이트밸런스의 R·G·B 게인, 128 = ×1 (WBSR / WBSG / WBSB). 셋을 함께 올리면 전체 색이 진해짐. v0.9.6부터. 이전 펌웨어에서 업그레이드하면 저장된 `colorSaturation`과 상관없이 모델 기본값으로 시작함 |
| `awbManualTemp` | 0~2 | 1 | 수동 화이트밸런스 색온도: 0 3000K, 1 5000K, 2 8000K (WBMT) |
| `redHue` `yellowHue` `greenHue` `blueHue` | 0~255 | 128 / 130 / 128 / 120 | 색별 색상 (HRYB / HYRG / HGBY / HBGR) |
| `redChroma` `yellowChroma` `greenChroma` `blueChroma` | 0~255 | 125 / 112 / 128 / 130 | 색별 채도 (HRCH / HYCH / HGCH / HBCH) |
| `highlightSuppression` / `highlightSupLevel` | 0~1 / 0~255 | 1 / 100 | 밝은 영역 색 억제와 임계값 (CSHO / CSHT) |
| `edgeSuppression` / `edgeSuppressionWdr` | 0~40 | 20 / 20 (v0.9.4 전은 2 / 20) | 경계 색 억제, WDR 꺼짐·켜짐 (CSEN / CSEW) |
| `lowlightSuppression` | 0~1 | 1 | 저조도 색 억제 (CSLO) |
| `shpEdgeBoost` | 0~255 | 8 | 엣지 강조 (SPEB) |
| `shpBigEdge` / `shpSmallEdge` | 0~255 | 64 / 200 | 큰·작은 엣지 선명도 (SPBE / SPSE) |
| `shpEdgeLimit` | 0~255 | 0 | 윤곽 강조 문턱값: 이보다 작은 밝기 변화는 강조하지 않음 (SPEL) |
| `gamma` | 0~7 | 1 | 감마: 0~6 = 0.45~0.75(0.05 단위), 7 적응형 (GMML) |
| `gammaDay` / `gammaNight` | 0~6 | 2 / 2 | 적응형 감마의 주간·야간 값 (GMMD / GMMN) |
| `ace` / `aceStrength` | 0~3 / 0~255 | 0 / 50 | ACE: 0 끔, 1 낮음, 2 중간, 3 높음과 강도 (ACLV / ACWT) |
| `aceBrightness` | 0~64 | 40 | ACE·디포그 밝기 (ACBT) |
| `nr3d` / `nr2d` | 0~255 | 10 / 2 | 3D·2D DNR (DN3L / DN2D). `noiseReduction.level`과 연동 |
| `nr2dEdge` | 0~4 | 0 | 2D DNR 엣지 레벨 (DN2E) |
| `shpAgcLow` / `shpAgcMid` / `shpAgcHigh` | 0~99 | 30 / 60 / 80 | 저조도 구간의 시작·중간·최대 지점, 센서 최대 게인 대비 % (SPAL / SPAM / SPAH) |
| `shpBigMid` / `shpBigHigh` | 0~255 | 80 / 60 | 중간·최대 지점의 큰 엣지 선명도, `shpBigEdge` 대비 % (SPBM / SPBH). `options.shpBand`일 때 |
| `shpSmallMid` / `shpSmallHigh` | 0~255 | 20 / 10 | 중간·최대 지점의 작은 엣지 선명도, `shpSmallEdge` 대비 % (SPSM / SPSH). `options.shpBand`일 때 |
| `nr3dNight` / `nr2dNight` | 0~255 | 200 / 96 | 저조도 3D·2D DNR: 저조도 구간을 지나며 이 값까지 올라감 (DN3N / DN2N) |
| `nrAgcLink` | 0~1 | 1 | 게인 연동 3D DNR: 3D DNR 강도도 게인에 따라 단계적으로 올림 (DN3I) |
| `lowAgcStart` / `lowAgcMid` / `lowAgcMax` | 0~100 | 40 / 70 / 90 | 채도·밝기 구간의 시작·중간·최대 지점, 센서 최대 게인 대비 % (WBDA / WBDB / WBDC). `options.agcRange`일 때 |
| `lowSatMid` / `lowSatMax` | 0~255 | 179 / 77 | 중간·최대 지점의 채도 (256 = 100 %) (WBDV / WBDW) |
| `lowBrtMid` / `lowBrtMax` | 0~255 | 128 / 64 | 중간·최대 지점의 밝기 목표 배율 (128 = ×1) (EBMD / EBMX) |
| `agcTarget` | 0~100 | 60 | 저조도 밝기: 게인이 올라갈 때의 밝기 목표, 평소 대비 % (EBTN) |
| `dnThreshold` / `dnMargin` | 0~20 | 7 / 12 | 자동 주야 전환 기준·여유 (TNAT / TNAM) |
| `dnExtern` | bool | `false` | `true`면 `irCutFilter: AUTO`를 게인 대신 조도 센서(ADC) 값으로 판단 (TNMD 3). 웹의 '자동 (ADC)' |
| `dnSchedule` | bool | `false` | `true`면 `irCutFilter: AUTO`를 요일별 시각으로 판단. `dnExtern`보다 우선. 웹의 '스케줄'. v0.9.8-aa9c657부터 |
| `dnDays` | 7개 배열 | 모두 `{"day": "06:00", "night": "18:00"}` | 일요일부터 요일별 주간·야간 시작 시각(`HH:MM`, 장치 현지 시각). 한 요일의 두 시각은 달라야 함. 생략하거나 빈 배열이면 지금 값 유지. v0.9.8-aa9c657부터 |
| `dnAdcThreshold` / `dnAdcMargin` | 0~255 / 1~127 | 85 / 25 | 조도 센서 전환 기준(ADC / 4 단위). 임계값 - 마진과 임계값 + 마진에서 전환 (TNNT / TNDT). v0.9.8부터 |
| `dnAdcPolarity` | 0~1 | 1 | 0 낮은 값이 주간(+ 마진에서 야간으로), 1 높은 값이 주간(- 마진에서 야간으로). v0.9.8부터 |
| `irLed` | 0~2 | 2 | IR LED 모드: 0 항상 끔, 1 항상 켬, 2 자동(`irCutFilter: OFF`이거나 `dnExtern`·`dnSchedule`로 판단한 야간에 켬. 게인으로 판단하는 `AUTO`에서는 켜지 않음) (TNLO / IRSW) |
| `irLedReverse` | 0~1 | 1 | IR LED 제어 반전 (IRSW) |
| `irLedPower` | 0~255 | 255 | IR LED 세기 (TNLP) |
| `irLedSat` | 0~255 | 5 | IR LED 켜짐 때 채도 (TNLS) |
| `focusMode` | 0~2 | 렌즈 값 | 0 수동, 1 줌 추적, 2 줌 추적+AF (`focus.autoFocusMode`와 연동) |
| `afSpeed` | 0~255 | 렌즈 값 | AF 속도 (`focus.defaultSpeed`와 연동) |
| `lensLock` | bool | `false` | 렌즈 잠금 |

- MK-2525·MK-2625는 다음 기본값이 다릅니다(v0.9.4부터): `agcTarget` 50, `nr3d` 50, `shpBigEdge` 24, `shpSmallEdge` 100, `redChroma` 110, `greenHue` 118. MK-2532는 색별 색상·채도가 모두 128입니다.
- v0.9.8에서 `dnExtPolarity`·`dnExtToNight`·`dnExtToDay`가 `dnAdcThreshold`·`dnAdcMargin`·`dnAdcPolarity`로 바뀌고 GPIO 입력은 없어졌습니다. `irLed` 1의 뜻도 '야간에 켬'에서 '항상 켬'으로 바뀌었고, 예전의 1은 업그레이드하면 2가 됩니다. `options.irLedModeMax`는 없어졌습니다. 연동 프로그램이 이 항목을 쓰면 고쳐야 합니다.
- 정수 항목에 `-1`을 보내면 그 항목은 바꾸지 않습니다.
- 저조도 구간의 세 지점은 시작 ≤ 중간 ≤ 최대가 되게 보내십시오(장비는 순서를 검사하지 않습니다).
- v0.9.1까지 있던 `ext.lowlight`(컬러 저조도 보정 객체)는 v0.9.2에서 없어졌습니다. 보내도 무시합니다. 같은 목적은 저조도 구간 항목(`shpAgc*`, `nr*Night`, `lowAgc*`, `lowSat*`, `lowBrt*`, `agcTarget`)으로 조정합니다.

`status` 응답:

```json
{
  "focusStatus": { "moveStatus": "IDLE", "position": 0.908 },
  "live": { "agc": 3, "agcPercent": 1, "exposureUs": 33333.3, "sensorFps": 30.0, "shutterRaw": 4015, "wdr": false, "extInput": -1, "schedule": -1 }
}
```

`live.agcPercent`는 지금 게인을 센서 최대 게인(`options.agcMax`) 대비 %로 나타낸 값이며, 저조도 구간(`ext.shpAgc*`, `lowAgc*`)과 같은 단위입니다(v0.9.2부터, 모르면 -1). `agc`는 게인(AGC 코드), `exposureUs`는 셔터 시간(µs), `sensorFps`는 센서 출력 fps입니다. v0.9.1까지 있던 `live.lowlight`는 없어졌습니다.

`live.extInput`은 조도 센서의 지금 ADC 값(0~1023)입니다(v0.9.6부터). `ext.dnExtern`이 켜져 조도 센서로 주야를 판단할 때만 값이 있고, 아니면 `-1`입니다. 4로 나누면 `dnAdcThreshold`·`dnAdcMargin`과 같은 단위가 됩니다. v0.9.7까지 있던 `extInputGpio`는 없어졌습니다.

`live.schedule`은 `ext.dnSchedule`이 켜졌을 때의 지금 상태입니다: `0` 주간, `1` 야간. 스케줄을 쓰지 않거나 장치 시계가 설정되지 않아 게인으로 판단하는 동안은 `-1`입니다(v0.9.8-aa9c657부터).

`POST /imaging/focus` 요청 (하나만, 응답 `{}`):

| 본문 | 동작 |
| --- | --- |
| `{"onePush": true}` | 원터치 AF |
| `{"absolute": 0.5, "speed": 1}` | 절대 위치로 (0~1) |
| `{"continuous": 0.3}` | 속도로 이동 (-1~1, 음수는 가까이) |
| `{"stop": true}` | 정지 |

`GET /imaging/lens/focus-limit` 응답 (모터 스텝 단위):

```json
{ "limit": 450, "position": 1012, "max": 2800 }
```

`PUT` 요청 (응답 `{}`):

```json
{ "limit": 450 }
```

`limit`은 포커스의 최소 위치입니다(0~`max`, 0은 제한 없음). 광각에서 렌즈가 경통 밖으로 나오지 않게 하며 버튼 이동, 절대 이동, 프리셋, AF, 줌 추적에 모두 적용됩니다. 지금 위치가 한계보다 낮으면 한계까지 움직입니다. 값은 렌즈 모듈마다 저장되고 공장 초기화해도 유지됩니다. 포커스가 없는 모델은 `ActionNotSupported`입니다.

### 5.6 OSD (화면 글자)

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/media/osd` | User | OSD 목록 |
| `GET /api/v1/media/osd-options` | User | 고를 수 있는 값 |
| `POST /api/v1/media/osd` | Operator | 추가 → `{"token": "OSD_1"}` |
| `PUT /api/v1/media/osd/{토큰}` | Operator | 변경 |
| `DELETE /api/v1/media/osd/{토큰}` | Operator | 삭제 |

`GET` 응답:

```json
[
  {
    "token": "OSD_1",
    "type": "Text",
    "videoSourceConfigurationToken": "VideoSourceConfig_0",
    "position": { "type": "UpperLeft", "pos": { "x": 0.0, "y": 0.0 } },
    "textString": {
      "type": "DateAndTime",
      "dateFormat": "yyyy-MM-dd",
      "timeFormat": "HH:mm:ss",
      "plainText": "",
      "fontSize": 32,
      "fontColor": { "colorspace": "http://www.onvif.org/ver10/colorspace/YCbCr", "x": 235.0, "y": 128.0, "z": 128.0 },
      "background": false,
      "backgroundColor": { "colorspace": "http://www.onvif.org/ver10/colorspace/YCbCr", "x": 16.0, "y": 128.0, "z": 128.0 }
    }
  }
]
```

`POST` / `PUT` 요청 예 (오른쪽 아래에 글자):

```json
{
  "type": "Text",
  "videoSourceConfigurationToken": "VideoSourceConfig_0",
  "position": { "type": "LowerRight" },
  "textString": { "type": "Plain", "plainText": "1F 로비", "fontSize": 32 }
}
```

`osd-options` 응답:

```json
{
  "maxOsds": 8,
  "textTypes": ["Plain", "Date", "Time", "DateAndTime", "LensStatus"],
  "dateFormats": ["yyyy-MM-dd", "yyyy/MM/dd", "MM/dd/yyyy", "dd/MM/yyyy"],
  "timeFormats": ["HH:mm:ss", "hh:mm:ss tt"],
  "fontSize": { "min": 32, "max": 100 },
  "maxMasks": 4,
  "maskRectangleOnly": true
}
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `type` | `Text`만 | `Text` |
| `videoSourceConfigurationToken` | `VideoSourceConfig_0` | |
| `position.type` | `UpperLeft` / `UpperRight` / `LowerLeft` / `LowerRight` / `Custom` | `UpperLeft` |
| `position.pos.x`, `y` | `Custom`일 때 -1~1 (가운데 0, 위쪽 +) | |
| `textString.type` | `Plain`(직접 입력) / `Date` / `Time` / `DateAndTime` / `LensStatus`(줌·포커스 상태, 전동 렌즈 모델) | `Plain` |
| `textString.plainText` | 64바이트 이하 (한글 가능) | `""` |
| `textString.dateFormat` | `yyyy-MM-dd` / `yyyy/MM/dd` / `MM/dd/yyyy` / `dd/MM/yyyy` | `yyyy-MM-dd` |
| `textString.timeFormat` | `HH:mm:ss`(24시간) / `hh:mm:ss tt`(12시간) | `HH:mm:ss` |
| `textString.fontSize` | 32~100 | 50 |
| `textString.fontColor`, `backgroundColor` | YCbCr, 각 0~255 | 흰색 {235,128,128} / 검정 {16,128,128} |
| `textString.background` | 배경 칠하기 | `false` |
| 개수 | 최대 8개 (`MaxOSDs`) | |

### 5.7 프라이버시 마스크

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/media/masks` | User | 마스크 목록 |
| `POST /api/v1/media/masks` | Operator | 추가 → `{"token": "Mask_1"}` |
| `PUT /api/v1/media/masks/{토큰}` | Operator | 변경 |
| `DELETE /api/v1/media/masks/{토큰}` | Operator | 삭제 |

`POST` 요청 (화면 왼쪽 위 1/4을 가림):

```json
{
  "configurationToken": "VideoSourceConfig_0",
  "polygon": [ { "x": -1.0, "y": 1.0 }, { "x": 0.0, "y": 1.0 }, { "x": 0.0, "y": 0.0 }, { "x": -1.0, "y": 0.0 } ]
}
```

`GET` 응답:

```json
[
  {
    "token": "Mask_1",
    "configurationToken": "VideoSourceConfig_0",
    "type": "Color",
    "enabled": true,
    "color": { "colorspace": "http://www.onvif.org/ver10/colorspace/YCbCr", "x": 16.0, "y": 128.0, "z": 128.0 },
    "polygon": [ { "x": -1.0, "y": 1.0 }, { "x": 0.0, "y": 1.0 }, { "x": 0.0, "y": 0.0 }, { "x": -1.0, "y": 0.0 } ]
  }
]
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `configurationToken` | `VideoSourceConfig_0` (필수) | |
| `type` | `Color`만 | `Color` |
| `polygon` | 꼭짓점 4개(사각형), 각 x·y -1~1 (가운데 0, 위쪽 +) | |
| `color` | YCbCr, 각 0~255 | 검정 {16,128,128} |
| `enabled` | 켜기 | `true` |
| 개수 | 최대 `osd-options.maxMasks` (4. 마스크와 영상의 객체 박스가 ISP 사각형 32개를 나눠 씀) | |

## 6. PTZ·입출력·이벤트·AI

### 6.1 PTZ (전동 줌·포커스 모델)

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/ptz/nodes` | User | PTZ 축과 프리셋 수 |
| `GET /api/v1/ptz/status` | User | 현재 위치·동작 상태 |
| `POST /api/v1/ptz/move` | Operator | 이동 |
| `POST /api/v1/ptz/home` | Operator | 홈 위치로 |
| `GET /api/v1/ptz/presets` | User | 프리셋 목록 |
| `POST /api/v1/ptz/presets` | Operator | 현재 위치를 프리셋으로 저장 |
| `POST /api/v1/ptz/presets/{토큰}` | Operator | 프리셋으로 이동 |
| `DELETE /api/v1/ptz/presets/{토큰}` | Operator | 프리셋 삭제 |

`nodes` 응답:

```json
[ { "token": "PTZNode_0", "name": "PTZNode", "hasPanTilt": false, "hasZoom": true, "homeSupported": true, "maximumNumberOfPresets": 64 } ]
```

`status` 응답:

```json
{ "position": { "pan": 0.0, "tilt": 0.0, "zoom": 0.3 }, "panTiltMove": "IDLE", "zoomMove": "IDLE" }
```

`zoomMove`: `IDLE` / `MOVING`

`POST /ptz/move` 본문 (하나만, 응답 `{}`):

| 본문 | 동작 | 범위 |
| --- | --- | --- |
| `{"continuous": {"zoom": 0.5}, "timeout": "PT5S"}` | 속도로 이동, `timeout` 뒤 자동 정지 | zoom -1~1 (음수 와이드), timeout 기본 `PT5S` |
| `{"absolute": {"zoom": 0.3}, "speed": 1}` | 절대 위치로 | zoom 0(와이드)~1(망원) |
| `{"relative": {"zoom": 0.1}, "speed": 1}` | 현재 위치에서 상대 이동 | 결과가 0~1을 넘으면 끝에서 멈춤 |
| `{"home": true}` | 홈 위치로 | |
| `{"stop": true}` | 정지 | |

`speed`는 0~1이며 기본값 1입니다. 범위를 벗어나면 `400 velocity out of range` / `zoom out of range`입니다.

`POST /ptz/presets` 요청과 응답:

```json
{ "name": "Gate" }
```

```json
{ "token": "Preset_1" }
```

기존 프리셋 위치를 덮어쓰려면 `{"name": "Gate", "token": "Preset_1"}`처럼 `token`을 함께 보냅니다. 최대 64개입니다.

`GET /ptz/presets` 응답:

```json
[ { "token": "Preset_1", "name": "Gate", "position": { "pan": 0.0, "tilt": 0.0, "zoom": 0.3 }, "focus": 0.52 } ]
```

`POST /ptz/presets/{토큰}` 요청은 `{}` 또는 `{"speed": 1}`입니다.

### 6.2 이벤트

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/events/topics` | User | 장치가 낼 수 있는 이벤트 토픽 |
| `GET /api/v1/events?topic=` | User | 토픽별 현재 상태 (최근 일어난 순간 이벤트 포함) |
| `GET /api/v1/push?ch=` | User | 실시간 이벤트 스트림 (Server-Sent Events) |

`topics` 응답 (일부):

```json
[
  { "topic": "tns1:RuleEngine/CellMotionDetector/Motion", "isProperty": true, "source": ["VideoSourceConfigurationToken", "VideoAnalyticsConfigurationToken", "Rule"], "data": ["IsMotion"] },
  { "topic": "tns1:Device/Trigger/DigitalInput", "isProperty": true, "source": ["InputToken"], "data": ["LogicalState"] },
  { "topic": "tns1:RuleEngine/LineDetector/Crossed", "isProperty": false, "source": ["VideoSourceConfigurationToken", "VideoAnalyticsConfigurationToken", "Rule"], "data": ["ObjectId", "Direction"] }
]
```

MK-5535의 이벤트 토픽:

| 토픽 | 종류 | 데이터 | 내용 |
| --- | --- | --- | --- |
| `tns1:RuleEngine/CellMotionDetector/Motion` | 상태 | `IsMotion` | 모션 감지 |
| `tns1:VideoSource/MotionAlarm` | 상태 | `State` | 모션 알람 (Profile S 호환) |
| `tns1:RuleEngine/FieldDetector/ObjectsInside` | 상태 | `IsInside`, `ImageRef` | AI 영역 침입 |
| `tns1:RuleEngine/LoiteringDetector/ObjectIsLoitering` | 상태 | `IsLoitering`, `ImageRef` | AI 배회 |
| `tns1:RuleEngine/LineDetector/Crossed` | 순간 | `ObjectId`, `Direction`, `ImageRef` | AI 라인 통과 |
| `tns1:RuleEngine/ObjectAppearing` | 순간 | `ObjectId`, `ImageRef` | AI 영역에 나타남 |
| `tns1:RuleEngine/ObjectsMissing` | 순간 | `ObjectId`, `ImageRef` | AI 영역에서 사라짐 |
| `tns1:RuleEngine/mk:ObjectDetector/ObjectDetected` | 상태 | `IsDetected` | AI 객체가 화면에 있음 |
| `tns1:RuleEngine/AudioDetector/Class` | 순간 | `Class`(`scream`), `Score`(0~1), `Loudness`(dBFS) | 비명 감지 (마이크가 있는 모델. 소스 `AudioSource`, `Rule` = `ScreamDetector`) |
| `tns1:VideoSource/SignalLoss` | 상태 | `State` | 영상 신호 끊김 |
| `tns1:VideoSource/DayNightVision` | 상태 | `State` | 주간·야간 전환 |
| `tns1:Device/Trigger/DigitalInput` | 상태 | `LogicalState` | 디지털 입력 |
| `tns1:Device/Trigger/Relay` | 상태 | `LogicalState` | 릴레이 출력 |
| `tns1:PTZController/PTZPresets/PresetReached` | 순간 | `PresetToken` | 프리셋 도착 |
| `tns1:Device/HardwareFailure/StorageFailure` | 상태 | `Failed` | SD 카드 오류 |
| `tns1:Device/mk:Recording/State` | 상태 | `State` | 녹화 상태 |
| `tns1:Device/mk:Ddns/Status` | 상태 | `Result` | DDNS 갱신 결과 |

AI 규칙 이벤트의 `ImageRef`는 그 객체의 스냅샷 주소입니다(6.5절 객체 스냅샷). 스냅샷이 꺼져 있거나 아직 없으면 빈 값입니다.

`events` 응답 (일부):

```json
[
  {
    "topic": "tns1:RuleEngine/CellMotionDetector/Motion",
    "utcTime": "2026-12-09T10:03:03Z",
    "propertyOperation": "Initialized",
    "source": [ { "name": "VideoSourceConfigurationToken", "value": "VideoSourceConfig_0" }, { "name": "VideoAnalyticsConfigurationToken", "value": "VideoAnalytics_0" }, { "name": "Rule", "value": "MyMotionDetectorRule" } ],
    "key": [],
    "data": [ { "name": "IsMotion", "value": "false" } ]
  },
  {
    "topic": "tns1:Device/Trigger/DigitalInput",
    "utcTime": "2026-12-09T10:03:03Z",
    "propertyOperation": "Initialized",
    "source": [ { "name": "InputToken", "value": "DigitalInput_0" } ],
    "key": [],
    "data": [ { "name": "LogicalState", "value": "false" } ]
  }
]
```

`propertyOperation`: `Initialized`(처음 상태) / `Changed`(바뀜). 순간 이벤트에는 `pulse: true`가 붙습니다. `topic` 쿼리로 토픽을 거를 수 있습니다(예: `?topic=tns1:Device/Trigger/DigitalInput`).

**실시간 스트림 (`/push`)**

| 쿼리 | 값 |
| --- | --- |
| `ch` | 받을 채널, 쉼표로 구분: `events`(이벤트), `ai`(AI 객체), `motion`(모션 격자) |

```bash
curl -k -N --digest -u admin:<비밀번호> 'https://192.168.0.100/api/v1/push?ch=events,ai'
```

응답 (`Content-Type: text/event-stream`):

```
event: hello
data: {"boot":"db1dfff650f5d596","pingMs":15000,"pulseShowMs":3000}

event: events
data: [{"topic":"tns1:RuleEngine/mk:ObjectDetector/ObjectDetected","utcTime":"2026-12-09T10:04:54Z","propertyOperation":"Changed","source":[{"name":"VideoSourceConfigurationToken","value":"VideoSourceConfig_0"}],"key":[],"data":[{"name":"IsDetected","value":"true"}]}]

event: ai
data: {"running":true,"seq":244,"utcMs":1796810694554,"objects":[{"id":3,"label":"PERSON","score":0.87,"box":[0.058,0.35,0.158,0.9]}],"activeRegions":[],"intruding":[],"loitering":[],"events":[]}

event: motion
data: {"columns":22,"rows":18,"cells":"0000...","motion":false,"level":0.0,"seq":0}
```

| event | 내용 |
| --- | --- |
| `hello` | 연결 직후 한 번. `boot`가 바뀌면 장치가 재시작된 것 |
| `events` | 바뀐 이벤트 (`/events`와 같은 형식). 연결 직후에는 현재 상태 전부 |
| `ai` | AI 분석 결과 (6.5절 `/ai/objects`와 같은 형식) |
| `motion` | 모션 격자 (6.5절 `/analytics/motion`과 같은 형식) |
| (주석 줄) | `pingMs`마다 연결 유지용 빈 줄 |

동시 연결 수에는 제한이 있습니다. 모두 쓰이고 있으면 `503 PushLimit`이므로 `/events`를 주기적으로 조회하십시오. VMS 연동에는 ONVIF 이벤트(PullPoint)나 MQTT(7.6절)도 쓸 수 있습니다.

### 6.3 디지털 입력·릴레이 출력

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/deviceio/inputs` | User | 입력 목록 |
| `PUT` / `PATCH /api/v1/deviceio/inputs` | Operator | 입력 설정 |
| `GET /api/v1/deviceio/relays` | User | 릴레이 목록 |
| `PUT /api/v1/deviceio/relays/{토큰}` | Operator | 릴레이 설정 |
| `PUT /api/v1/deviceio/relays/{토큰}/state` | Operator | 릴레이 켜고 끄기 |

`inputs` 응답과 `PUT` 요청:

```json
[ { "token": "DigitalInput_0", "idleState": "open" } ]
```

`relays` 응답:

```json
[ { "token": "RelayOutput_0", "mode": "Bistable", "idleState": "open", "delayTime": "PT1S" } ]
```

`PUT /deviceio/relays/RelayOutput_0` 요청 (응답 `{}`):

```json
{ "mode": "Monostable", "idleState": "open", "delayTime": "PT3S" }
```

`PUT /deviceio/relays/RelayOutput_0/state` 요청 (응답 `{}`):

```json
{ "state": "active" }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| 입력 `idleState` | `open`(평상시 열림, NO) / `closed`(평상시 닫힘, NC) | `open` |
| 릴레이 `mode` | `Bistable`(켜면 끌 때까지 유지) / `Monostable`(켜면 `delayTime` 뒤 자동으로 꺼짐) | `Bistable` |
| 릴레이 `idleState` | `open` / `closed` (꺼진 상태의 접점) | `open` |
| 릴레이 `delayTime` | xs:duration, 0 이상 (예: `PT1S`, `PT0.5S`). `Monostable`일 때 켜져 있는 시간 | `PT1S` |
| `state` | `active`(켜기) / `inactive`(끄기) | |

### 6.4 이벤트 동작 (릴레이·오디오 재생·LED)

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/actions` | User |
| `PUT /api/v1/actions` | Operator |

요청 (모션이 감지되면 릴레이를 5초 켜기, 비명이 감지되면 오디오 파일 `clip1`을 두 번 재생, 디지털 입력이 있는 동안 LED1을 빠르게 깜박임):

```json
{
  "relayActions": [
    { "name": "Motion relay", "enabled": true, "triggerFilter": "tns1:RuleEngine/CellMotionDetector/Motion", "relayToken": "RelayOutput_0", "holdSec": 5 }
  ],
  "audioActions": [
    { "name": "Warning", "enabled": true, "triggerFilter": "tns1:RuleEngine/AudioDetector/Class", "clipId": "clip1", "repeat": 2, "intervalSec": 10 }
  ],
  "ledActions": [
    { "name": "Input LED", "enabled": true, "triggerFilter": "tns1:Device/Trigger/DigitalInput", "led": "LED1", "pattern": "FastBlink", "holdSec": 0 }
  ]
}
```

응답은 저장된 설정입니다 (요청과 같은 형식).

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `relayActions` | 릴레이 동작, 최대 4개 (릴레이가 있는 모델) | `[]` |
| `audioActions` | 오디오 재생 동작, 최대 4개 (스피커가 있는 모델. 없는 모델에 넣으면 `ActionNotSupported`) | `[]` |
| `ledActions` | LED 동작, 최대 4개 (LED가 있는 모델, v0.9.8-aa9c657부터) | `[]` |
| `name` | 1~32바이트 | |
| `enabled` | 켜기 | `true` |
| `triggerFilter` | 이벤트 토픽(6.2절), 여러 개는 `\|`로 구분. 켜져 있으면 비울 수 없음 | |
| `relayToken` | (릴레이) 있는 릴레이 토큰 (`RelayOutput_0`) | |
| `holdSec` | (릴레이·LED) 0~3600. 0이면 이벤트가 이어지는 동안만 켬 | 0 |
| `led` | (LED) `LED1` / `LED2` / `LINK` | |
| `pattern` | (LED) `On` / `Off` / `Blink` / `FastBlink` | `Blink` |
| `clipId` | (오디오) 오디오 파일 `id` (6.7절). 없는 파일이면 `400` | |
| `repeat` | (오디오) 1~10 (재생 횟수) | 1 |
| `intervalSec` | (오디오) 0~3600. 마지막 재생이 끝나고 이 시간 안에는 다시 재생하지 않음 | 10 |

- 오디오 동작은 트리거 이벤트가 **시작될 때** 한 번 재생합니다. 이미 소리가 재생 중이면 끊지 않고 건너뜁니다.
- LED 동작은 동작하는 동안 LED 설정(6.8절)보다 우선합니다. 같은 LED를 쓰는 동작이 여럿이면 목록 앞쪽이 적용됩니다.
- `PUT`은 전체를 바꿉니다. **뺀 목록은 비워지므로**, 예전 형식대로 `ledActions` 없이 보내면 LED 동작이 지워집니다. `GET`으로 읽은 값을 고쳐 보내십시오.
- 동작이 쓰는 오디오 파일은 지울 수 없습니다(`400 used by the event action <이름>`).

### 6.5 AI·모션

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/ai/models` | User | AI 모델과 감지 종류 |
| `GET /api/v1/ai/configuration` | User | AI 설정 |
| `PUT /api/v1/ai/configuration` | Operator | AI 설정 변경. 응답은 저장된 설정 |
| `GET /api/v1/ai/objects` | User | 지금 감지된 객체 |
| `GET /api/v1/ai/snapshots` | User | 최근 객체 스냅샷 목록 (최신순) |
| `GET /api/v1/ai/snapshots/{번호}` | User | 객체 스냅샷 JPEG |
| `GET http://<IP>/snapshot/object/{번호}.jpg` | User | 같은 JPEG (ONVIF·MQTT `ImageRef`가 주는 주소) |
| `GET /api/v1/analytics/motion` | User | 모션 격자 상태 |
| `GET /api/v1/analytics/configurations` | User | 모션 감지 설정 (ONVIF 분석 설정) |
| `PUT /api/v1/analytics/configurations/{토큰}` | Operator | 모션 감지 설정 변경 |

`ai/models` 응답:

```json
{
  "available": true,
  "snapshots": true,
  "videoBoxes": true,
  "models": [
    { "name": "OBJECTS", "labels": ["PERSON", "CAR", "MOTORCYCLE", "BICYCLE", "TRUCK", "BUS"] },
    { "name": "FACE", "labels": ["FACE"] }
  ]
}
```

`snapshots`는 객체 스냅샷, `videoBoxes`는 영상에 객체 박스 표시를 쓸 수 있는지입니다.

`PUT /ai/configuration` 요청 (사람 침입·배회 영역 1개, 사람·차 라인 1개, 제외 영역 1개, 객체 스냅샷 켬):

```json
{
  "enabled": true,
  "model": "OBJECTS",
  "fps": 10,
  "speed": 7,
  "classes": [
    { "label": "PERSON", "enabled": true, "threshold": 60 },
    { "label": "CAR", "enabled": true, "threshold": 50 }
  ],
  "regions": [
    {
      "name": "Region1", "enabled": true,
      "polygon": [ { "x": 0.1, "y": 0.1 }, { "x": 0.9, "y": 0.1 }, { "x": 0.9, "y": 0.9 }, { "x": 0.1, "y": 0.9 } ],
      "classes": ["PERSON"],
      "intrusion": true, "appearance": false, "disappearance": false,
      "loitering": true, "loiteringSec": 30,
      "intrusionMotion": true, "appearanceMotion": false, "disappearanceMotion": false, "loiteringMotion": false
    }
  ],
  "lines": [
    {
      "name": "Line1", "enabled": true,
      "a": { "x": 0.2, "y": 0.5 }, "b": { "x": 0.8, "y": 0.5 },
      "classes": ["PERSON", "CAR"],
      "entering": true, "exiting": false,
      "enteringMotion": false, "exitingMotion": false
    }
  ],
  "exclusions": [
    { "name": "Tree", "enabled": true,
      "polygon": [ { "x": 0.7, "y": 0.0 }, { "x": 1.0, "y": 0.0 }, { "x": 1.0, "y": 0.3 }, { "x": 0.7, "y": 0.3 } ] }
  ],
  "snapshots": { "enabled": true, "bestShot": true, "ruleEvents": true, "stream": "VideoEncoderConfig_0" },
  "videoBoxes": { "enabled": false, "shape": "outline", "color": "", "opacity": 100 }
}
```

응답은 저장된 설정 전체입니다. `classes`는 모델의 모든 종류가 채워지고, `color`가 붙습니다.

```json
{
  "enabled": true, "model": "OBJECTS", "fps": 10, "speed": 7,
  "minObjectWidth": 100, "minObjectHeight": 100, "maxObjectWidth": 798, "maxObjectHeight": 798,
  "classes": [
    { "label": "PERSON", "enabled": true, "threshold": 60, "color": "#2f8cff" },
    { "label": "CAR", "enabled": true, "threshold": 50, "color": "#ff7a1a" },
    { "label": "MOTORCYCLE", "enabled": true, "threshold": 50, "color": "#22b35e" },
    { "label": "BICYCLE", "enabled": true, "threshold": 50, "color": "#e5484d" },
    { "label": "TRUCK", "enabled": true, "threshold": 50, "color": "#9b51e0" },
    { "label": "BUS", "enabled": true, "threshold": 50, "color": "#0f9fa8" }
  ],
  "regions": [ { "name": "Region1", "...": "요청과 같음" } ],
  "lines": [ { "name": "Line1", "...": "요청과 같음" } ],
  "exclusions": [ { "name": "Tree", "...": "요청과 같음" } ],
  "snapshots": { "enabled": true, "bestShot": true, "ruleEvents": true, "stream": "VideoEncoderConfig_0" },
  "videoBoxes": { "enabled": false, "shape": "outline", "color": "", "opacity": 100 }
}
```

객체 크기를 보내지 않으면(또는 0이면) 기본값을 해상도에 맞춰 채웁니다. 위 예는 MK-5535(2592×1944)의 기본값입니다.

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `enabled` | AI 감지 켜기 | `false` |
| `model` | `OBJECTS`(사람·차량) / `FACE`(얼굴) (`/ai/models`의 `name`) | `OBJECTS` |
| `fps` | 5~15 (초당 분석 횟수. 범위 밖 값은 끝값으로 저장) | 10 |
| `speed` | 1~7 (NPU 속도 단계. 범위 밖 값은 끝값으로 저장) | 7 |
| `minObjectWidth`, `minObjectHeight` | 픽셀. 32 ~ 영상 너비·높이의 절반. 이보다 작은 객체는 표시·이벤트에서 뺌. 기준은 센서 해상도(회전 90°면 너비·높이가 바뀜) | 1920×1080 기준 64를 해상도에 맞춰 환산 (MK-5535 100) |
| `maxObjectWidth`, `maxObjectHeight` | 픽셀. 32 ~ 영상 너비·높이의 절반. 이보다 큰 객체는 뺌 | 1920×1080 기준 512를 환산 (MK-5535 798) |
| `classes[].label` | 모델의 `labels` 중 하나: `PERSON` `CAR` `MOTORCYCLE` `BICYCLE` `TRUCK` `BUS` / `FACE` | |
| `classes[].enabled` | 이 종류 감지 | `true` |
| `classes[].threshold` | 10~90 (%, 최소 신뢰도. 범위 밖 값은 끝값으로 저장) | 50 |
| `classes[].color` | `#rrggbb` (웹 화면의 상자 색) | 종류별 기본색 |
| `regions` | 최대 4개 | `[]` |
| `regions[].name` | 1~32바이트, 영역·라인 모두에서 겹치면 안 됨 | |
| `regions[].enabled` | 규칙 켜기 | `false` |
| `regions[].polygon` | 꼭짓점 3~8개, 각 x·y 0~1 (왼쪽 위 0,0) | |
| `regions[].classes` | 감지할 종류 (`label` 목록). 빈 목록은 켜진 종류 전부 | `[]` |
| `regions[].intrusion` | 침입: 객체가 영역 안에 있는 동안 `ObjectsInside` | `true` |
| `regions[].appearance` | 나타남: 영역에 들어오면 `ObjectAppearing` | `false` |
| `regions[].disappearance` | 사라짐: 영역 안의 객체가 사라지면 `ObjectsMissing` | `false` |
| `regions[].loitering` | 배회: 영역에 `loiteringSec` 이상 머물면 `ObjectIsLoitering` | `false` |
| `regions[].loiteringSec` | 5~600 (초. 범위 밖 값은 끝값으로 저장) | 30 |
| `regions[].intrusionMotion`, `appearanceMotion`, `disappearanceMotion`, `loiteringMotion` | 모션 감지 연동: 그 이벤트가 나면 모션 이벤트(`CellMotionDetector/Motion`, `VideoSource/MotionAlarm`)도 켬. 침입·배회는 이어지는 동안, 나타남·사라짐은 3초 | `false` |
| `lines` | 최대 4개 | `[]` |
| `lines[].name` | 1~32바이트, 영역·라인 모두에서 겹치면 안 됨 | |
| `lines[].enabled` | 규칙 켜기 | `false` |
| `lines[].a`, `b` | 라인 양 끝점, 각 x·y 0~1 | |
| `lines[].classes` | 감지할 종류. 빈 목록은 켜진 종류 전부 | `[]` |
| `lines[].entering` | A에서 B를 보고 섰을 때 오른쪽으로 넘어가면 통과 | `true` |
| `lines[].exiting` | 왼쪽으로 넘어가면 통과 | `true` |
| `lines[].enteringMotion`, `exitingMotion` | 모션 감지 연동: 그 방향으로 통과하면 모션 이벤트를 3초 켬 | `false` |
| `exclusions` | 제외 영역, 최대 4개. 상자 중심이 안에 있는 객체는 감지하지 않은 것으로 봄(표시·이벤트·스냅샷 없음). 나무·깃발처럼 오검출이 나는 곳을 덮음 | `[]` |
| `exclusions[].name` | 1~32바이트, 제외 영역끼리 겹치면 안 됨 | |
| `exclusions[].enabled` | 켜기 | `true` |
| `exclusions[].polygon` | 꼭짓점 3~8개, 각 x·y 0~1 | |
| `snapshots.enabled` | 객체 스냅샷 켜기 | `false` |
| `snapshots.bestShot` | 객체마다 가장 잘 보인 장면 한 장(나타나고 2초 안의 최선) | `true` |
| `snapshots.ruleEvents` | 규칙 이벤트(침입·배회·라인 통과·나타남·사라짐)마다 한 장 | `true` |
| `snapshots.stream` | 원본 스트림: 인코더 설정 토큰(`VideoEncoderConfig_0`~`2` = 스트림 1~3). 빈 값은 스트림 1. JPEG 스트림은 그 프레임을 그대로 잘라 쓰고, H.264/H.265 스트림은 같은 영상에서 잘라 JPEG로 만듦(H.264/H.265가 더 가벼움) | `""` |
| `videoBoxes.enabled` | 영상에 객체 박스 표시: 감지한 객체 상자를 ISP가 영상 자체에 그림(모든 스트림·녹화·스냅샷에 남음). 표시와 같은 필터(종류·신뢰도·크기·제외 영역)를 거친 객체, 한 번에 최대 28개 | `false` |
| `videoBoxes.shape` | `outline`(테두리) / `fill`(채움, 객체를 가림). 그 밖의 값은 `outline` | `"outline"` |
| `videoBoxes.color` | `#rrggbb`. 빈 값은 객체 종류별 색(`classes[].color`). 웹은 빨강·초록·파랑·노랑·청록·자홍·흰색·검정을 고름 | `""` |
| `videoBoxes.opacity` | `fill`일 때 100 / 50 / 25 (%). 그 사이 값은 가까운 위 단계로 | 100 |

`ai/objects` 응답:

```json
{
  "running": true,
  "seq": 759,
  "utcMs": 1796810746229,
  "objects": [ { "id": 7, "label": "PERSON", "score": 0.87, "box": [0.338, 0.35, 0.438, 0.9] } ],
  "activeRegions": ["Region1"],
  "intruding": [7],
  "loitering": [],
  "events": [ { "id": 162, "kind": "Appearing", "rule": "Region1", "utcMs": 1796809539302 } ]
}
```

| 필드 | 내용 |
| --- | --- |
| `running` | AI 분석 중 |
| `seq`, `utcMs` | 분석 프레임 번호와 시각 |
| `objects[].id` | 추적 번호 (같은 객체는 같은 번호) |
| `objects[].label`, `score` | 종류와 신뢰도(0~1) |
| `objects[].box` | `[왼쪽, 위, 오른쪽, 아래]`, 각 0~1 |
| `activeRegions` | 지금 객체가 있는 영역 이름 |
| `intruding`, `loitering` | 침입·배회 중인 객체 id |
| `events[].kind` | 최근 순간 이벤트: `Appearing` / `Missing` / `Crossed` 등 |

`ai/snapshots` 응답:

```json
{
  "available": true,
  "images": [
    { "id": "1796810746301", "utcMs": 1796810746229, "objectId": 7, "label": "PERSON",
      "trigger": "BestShot", "size": 8421, "url": "/snapshot/object/1796810746301.jpg" },
    { "id": "1796810745120", "utcMs": 1796810745010, "objectId": 7, "label": "PERSON",
      "trigger": "Region1", "size": 9105, "url": "/snapshot/object/1796810745120.jpg" }
  ],
  "stats": { "images": 2, "failed": 0, "copies": 3, "copyUsAvg": 900, "copyUsMax": 1400,
             "encodeUsAvg": 18000, "encodeUsMax": 29000, "bytesAvg": 8763 }
}
```

| 필드 | 내용 |
| --- | --- |
| `images[].id` | 스냅샷 번호(문자열). 이미지 주소에 씀 |
| `images[].utcMs` | 찍힌 영상의 시각 |
| `images[].objectId`, `label` | 객체 추적 번호와 종류 |
| `images[].trigger` | `BestShot` 또는 이벤트를 낸 규칙 이름 |
| `images[].size` | JPEG 바이트 수 |
| `stats` | 켠 뒤 누적: 만든 장수, 실패, 영상 복사 수, 복사·인코딩 시간(µs, 평균·최대), 평균 크기 |

- 스냅샷은 카메라 메모리에 최근 50장(2MB)까지만 남고, 재시작하면 지워집니다. 필요하면 받은 즉시 저장하십시오.
- 이미지는 사방으로 15% 넓게 잘라 긴 변 640픽셀 이하로 만듭니다(JPEG 스트림은 원래 크기). 초당 2장까지 만듭니다.
- 이벤트·메타데이터·MQTT 메시지의 `ImageRef`가 이미지 주소(`http://<IP>/snapshot/object/<번호>.jpg`, Digest 인증)입니다.

`analytics/motion` 응답:

```json
{ "columns": 22, "rows": 18, "cells": "000000...000", "motion": false, "level": 0.0, "seq": 0 }
```

`cells`는 칸마다 한 글자(`1` 움직임)로, 왼쪽 위부터 한 줄씩 22×18 = 396글자입니다.

**모션 감지 설정** — `GET /analytics/configurations` 응답:

```json
{
  "configurations": [
    {
      "token": "VideoAnalytics_0",
      "name": "VideoAnalytics",
      "useCount": 0,
      "analyticsModules": [
        {
          "name": "MyCellMotionModule", "type": "tt:CellMotionEngine",
          "parameters": {
            "simpleItem": [ { "name": "Sensitivity", "value": "70" } ],
            "elementItem": [ { "name": "Layout", "value": { "CellLayout": { "Columns": 22, "Rows": 18 } } } ]
          }
        }
      ],
      "rules": [
        {
          "name": "MyMotionDetectorRule", "type": "tt:CellMotionDetector",
          "parameters": {
            "simpleItem": [
              { "name": "MinCount", "value": "5" },
              { "name": "AlarmOnDelay", "value": "100" },
              { "name": "AlarmOffDelay", "value": "3000" },
              { "name": "ActiveCells", "value": "0P8A8A==" }
            ],
            "elementItem": []
          }
        }
      ]
    }
  ],
  "supportedModules": ["tt:CellMotionEngine"],
  "supportedRules": ["tt:CellMotionDetector"]
}
```

`PUT /analytics/configurations/VideoAnalytics_0`에는 `configurations[0]` 항목 **전체**를 고쳐 보내십시오. `analyticsModules`나 `rules`를 빼면 그 부분이 지워집니다.

| 항목 | 값 범위 | 기본값 |
| --- | --- | --- |
| `Sensitivity` | 0~100 (클수록 민감) | 70 |
| `MinCount` | 1 이상 (알람에 필요한 최소 움직인 칸 수) | 5 |
| `AlarmOnDelay` | ms (움직임이 이만큼 이어지면 알람) | 100 |
| `AlarmOffDelay` | ms (움직임이 멈추고 이만큼 지나면 해제) | 3000 |
| `ActiveCells` | 감지할 칸. 22×18 비트맵(왼쪽 위부터 한 줄씩, 1=감지)을 PackBits로 압축해 base64로 (ONVIF CellMotion 방식) | 모든 칸 |
| `Layout` | 22×18 고정 | |

`ActiveCells` 만들기 (Python):

```python
import base64

def packbits(data: bytes) -> bytes:
    out, i = bytearray(), 0
    while i < len(data):
        run = 1
        while i + run < len(data) and run < 128 and data[i + run] == data[i]:
            run += 1
        if run > 1:
            out += bytes([257 - run, data[i]]); i += run
        else:
            j = i
            while j < len(data) and j - i < 128 and (j + 1 >= len(data) or data[j + 1] != data[j]):
                j += 1
            out += bytes([j - i - 1]) + data[i:j]; i = j
    return bytes(out)

def active_cells(grid):            # grid[row][col] = 0/1, 18 x 22
    bits = "".join(str(v) for row in grid for v in row)
    bits += "0" * (-len(bits) % 8)
    raw = bytes(int(bits[k:k + 8], 2) for k in range(0, len(bits), 8))
    return base64.b64encode(packbits(raw)).decode()

print(active_cells([[1] * 22 for _ in range(18)]))   # 모든 칸
```

### 6.6 오디오 감지 (비명)

마이크가 있는 모델만 있습니다(없으면 `404 NotSupported`).

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/audio-detection` | User |
| `PUT /api/v1/audio-detection` | Operator (응답은 GET과 같은 형식) |

응답:

```json
{
  "enabled": true, "sensitivity": 50, "microphone": true,
  "state": { "receiving": true, "levelDb": -52.3, "noiseDb": -58.1, "score": 0.0, "active": false,
             "detections": 3, "lastUtcMs": 1797654321000, "lastScore": 0.82, "lastLoudness": -18.4 }
}
```

요청 예:

```json
{ "enabled": true, "sensitivity": 60 }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `enabled` | 비명 감지 켜기 | `false` |
| `sensitivity` | 0~100. 높을수록 작거나 먼 비명도 감지하지만 오경보가 늘어남 | 50 |
| `microphone` | (조회 전용) 마이크가 켜져 있는지(5.4절 `inputEnabled`). 꺼져 있으면 감지하지 않음 | |
| `state.receiving` | 최근 2초 안에 마이크 소리를 받았는지 | |
| `state.levelDb`, `noiseDb` | 지금 소리 크기와 배경 소음 (dBFS) | |
| `state.score` | 최근 약 0.5초 동안 비명과 비슷한 정도 (0~1) | |
| `state.active` | 지금 비명이 감지되고 있는지 | |
| `state.detections`, `lastUtcMs`, `lastScore`, `lastLoudness` | 시작 뒤 감지 횟수, 마지막 감지 시각(UTC ms, 0 = 없음)·점수·크기 | |

비명을 감지하면 6.2절의 `tns1:RuleEngine/AudioDetector/Class` 이벤트가 납니다. 녹화 트리거(3.4절), 이벤트 동작(6.4절), MQTT에 같은 토픽으로 씁니다.

### 6.7 오디오 파일 (스피커 재생)

스피커가 있는 모델만 있습니다(없으면 `404 NoEntity`).

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/audio/clips` | User | 파일 목록과 재생 상태 |
| `POST /api/v1/audio/clips?name=<이름>` | Operator | 파일 올리기. 본문은 WAV 파일 그대로 (`Content-Type: audio/wav`), 응답은 새 파일 `{id, name, durationMs}` |
| `PUT /api/v1/audio/clips/{id}` | Operator | 이름 바꾸기 `{"name": "..."}` |
| `DELETE /api/v1/audio/clips/{id}` | Operator | 지우기 (이벤트 동작이나 스케줄이 쓰는 파일은 거부) |
| `GET /api/v1/audio/clips/{id}/wav` | User | 파일을 8 kHz 16비트 WAV로 받기 (미리 듣기) |
| `POST /api/v1/audio/clips/{id}/play` | Operator | 카메라 스피커로 재생 `{"repeat": 1}` |
| `POST /api/v1/audio/play` | Operator | 연동용 재생 `{"clip": "<id 또는 이름>", "repeat": 1}` |
| `POST /api/v1/audio/stop` | Operator | 재생 멈춤 |

`GET /audio/clips` 응답 (재생·정지 요청의 응답도 같은 형식):

```json
{
  "clips": [ { "id": "clip1", "name": "Warning", "durationMs": 3200 }, { "id": "clip2", "name": "Doorbell", "durationMs": 1500 } ],
  "playing": { "id": "clip1", "name": "Warning", "by": "web admin", "repeat": 2, "round": 1, "positionMs": 1280, "durationMs": 3200 },
  "lastError": "",
  "usedMs": 4700,
  "limits": { "maxClips": 16, "maxClipSeconds": 60, "maxTotalSeconds": 300, "maxRepeat": 10, "maxName": 40 }
}
```

올리기 예:

```bash
curl -k --digest -u admin:<비밀번호> -H "Content-Type: audio/wav" \
     --data-binary @warning.wav "https://<IP>/api/v1/audio/clips?name=Warning"
```

| 항목 | 값 |
| --- | --- |
| 파일 형식 | WAV, 8000 Hz, 모노, 16비트 PCM 또는 G.711(μ-law / A-law). **변환하지 않으므로** 다른 형식은 `400 InvalidArgVal`(예: `WAV file: sample rate must be 8000 Hz (file: 44100 Hz)`) |
| 크기 | 파일 4MB까지(넘으면 `413 TooLarge`), 한 파일 0.1~60초, 최대 16개, 합계 300초 |
| 이름 | 1~40자, 제어 문자 불가, 다른 파일과 겹치면 안 됨 |
| `id` | 장치가 정함 (`clip1`, `clip2` …) |
| `playing` | 재생 중이면 파일·요청자(`by`: `web <사용자>`, `api <사용자>`, `action <동작 이름>`, `schedule <스케줄 이름>`)·반복 회차·위치, 아니면 `null` |
| `lastError` | 마지막 재생의 스피커 오류 (없으면 빈 문자열) |

- 한 번에 한 파일만 재생합니다. 재생 요청은 재생 중인 소리를 바꿉니다(이벤트 동작은 재생 중이면 건너뜀). 반복 사이에는 0.5초 쉽니다.
- 스피커가 꺼져 있으면(5.4절 `outputEnabled`) 재생 요청은 `404 ActionNotSupported` (`the speaker is off`)입니다.

#### 스케줄 오디오 출력

장비의 현지 시각이 정한 시:분이 되면 오디오 파일을 재생합니다(v0.9.8부터). 스피커가 없는 모델은 `404 NoEntity`입니다.

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/audio/schedules` | User | 스케줄 목록과 다음 재생 시각 |
| `PUT /api/v1/audio/schedules` | Operator | 목록 전체를 바꿈 `{"schedules": [...]}`. 응답은 `GET`과 같음 |

`GET` 응답:

```json
{
  "schedules": [
    { "name": "Opening", "enabled": true, "type": "Weekly", "weekdays": "0111110", "date": "", "time": "09:00", "clipId": "clip1", "repeat": 1,
      "nextUtc": 1798070400, "lastUtc": 0, "lastError": "" },
    { "name": "Notice", "enabled": true, "type": "Date", "weekdays": "0000000", "date": "2026-12-31", "time": "18:00", "clipId": "clip2", "repeat": 2,
      "nextUtc": 1798707600, "lastUtc": 0, "lastError": "" }
  ],
  "limits": { "maxSchedules": 16 }
}
```

| 항목 | 값 |
| --- | --- |
| `name` | 1~40자, 제어 문자 불가 |
| `type` | `Weekly`(고른 요일마다) / `Date`(그 날짜에 한 번) |
| `weekdays` | `Weekly`일 때 `0`/`1` 7자리, 일요일부터. 사용하는 스케줄은 하루 이상 골라야 함 |
| `date` / `time` | `YYYY-MM-DD` (`Date`일 때) / `HH:MM`, 장비 현지 시각 |
| `clipId` / `repeat` | 오디오 파일 `id` / 1~10 |
| `nextUtc` | 다음 재생 시각(UTC 초). 0이면 재생 예정 없음 (조회 전용) |
| `lastUtc` / `lastError` | 시작하거나 저장한 뒤 마지막으로 재생한 시각과 실패 이유. 아직 없으면 0 / 빈 문자열 (조회 전용) |

- 스케줄은 재생 중인 소리를 바꿉니다. 같은 시각의 스케줄은 차례로 재생합니다.
- 장비가 꺼져 있던 동안 지난 시각은 재생하지 않습니다.
- 스케줄이 쓰는 오디오 파일은 지울 수 없습니다(`400 used by the schedule <이름>`).
- 파일은 장치에 저장되어 재부팅해도 남고, 공장 초기화 `event`에서 지워집니다.

### 6.8 전면 LED

v0.9.8-aa9c657부터 있습니다. LED가 없는 모델은 `404 NoEntity`입니다.

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/leds` | User |
| `PUT /api/v1/device/leds` | Operator |

`GET` 응답 (`conditions`는 일부만 표시):

```json
{
  "leds": [
    { "led": "LED1", "mode": "Conditions",
      "rules": [ { "condition": "Motion", "pattern": "FastBlink", "holdSec": 3 }, { "condition": "ClientConnected", "pattern": "On", "holdSec": 3 } ],
      "otherwise": "Off", "state": { "pattern": "On", "by": "ClientConnected" } },
    { "led": "LED2", "mode": "Default", "rules": [], "otherwise": "Off", "state": { "pattern": "Off", "by": "Default" } },
    { "led": "LINK", "mode": "Default", "rules": [], "otherwise": "Off", "state": { "pattern": "On", "by": "Default" } }
  ],
  "conditions": [ { "id": "LinkUp", "momentary": false }, { "id": "Audio", "momentary": true } ],
  "limits": { "maxRules": 4, "maxHoldSec": 3600 }
}
```

`PUT` 요청 (뺀 LED와 필드는 그대로 둠, 응답은 `GET`과 같음):

```json
{ "leds": [ { "led": "LINK", "mode": "Off" } ] }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `led` | `LED1`(상태 LED 녹색) / `LED2`(상태 LED 적색) / `LINK`(링크 LED) | |
| `mode` | `Default`(기본 동작) / `On` / `Off` / `Blink`(1초 주기) / `FastBlink`(0.4초 주기) / `Conditions`(조건별 동작) | `Default` |
| `rules` | `Conditions`의 조건, 우선순위 순서로 최대 4개 | `[]` |
| `rules[].condition` | 아래 조건 id. 이 모델에서 쓸 수 있는 것은 응답의 `conditions` | |
| `rules[].pattern` | `On` / `Off` / `Blink` / `FastBlink` | `Blink` |
| `rules[].holdSec` | 1~3600. `momentary`가 `true`인 조건에서 표시할 시간(초) | 3 |
| `otherwise` | 맞는 조건이 없을 때의 상태 (`pattern`과 같은 값) | `Off` |
| `state.by` | (응답) 지금 상태의 이유: `System`(시작·종료 등) / `Action`(이벤트 동작) / `Default` / `Fixed`(항상 켬 등) / `Otherwise` / 조건 id | |

조건 id: `LinkUp`, `LinkDown`, `ClientConnected`, `ClientNone`, `Recording`, `RecordingError`, `Motion`, `AiObject`, `AiIntrusion`, `AiLoitering`, `AiLineCrossing`, `AiAppearing`, `AiDisappearing`, `Audio`(비명), `DigitalInput`, `Relay`, `StorageFailure`. 이 가운데 `AiLineCrossing`, `AiAppearing`, `AiDisappearing`, `Audio`가 순간 조건(`momentary`)입니다.

## 7. 네트워크·시간

> ⚠️ IP 주소나 포트를 바꾸면 응답 뒤 연결이 끊깁니다. 새 주소로 다시 접속하십시오.

### 7.1 네트워크 인터페이스

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/network/interface` | User |
| `PUT` / `PATCH /api/v1/device/network/interface` | Operator |

응답:

```json
{
  "token": "eth0",
  "enabled": true,
  "hwAddress": "18:66:96:xx:xx:xx",
  "mtu": 1500,
  "ipv4": { "enabled": true, "dhcp": false, "manual": [ { "address": "192.168.0.100", "prefixLength": 24 } ] },
  "ipv4Live": { "address": "192.168.0.100", "prefixLength": 24, "gateway": "192.168.0.1", "dns": ["192.168.0.1"] },
  "ipv6": { "enabled": true, "dhcp": "Auto", "acceptRouterAdvert": true, "manual": [] },
  "ipv6Live": { "addresses": [], "gateway": "", "gatewayFromRA": false, "dhcp": { "leased": false, "address": "", "dns": [], "leaseSec": 0 } }
}
```

`PATCH` 요청 예 (고정 IP로):

```json
{ "ipv4": { "enabled": true, "dhcp": false, "manual": [ { "address": "192.168.0.101", "prefixLength": 24 } ] } }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `ipv4.enabled`, `ipv6.enabled` | 둘 중 하나는 켜야 함 | `true` |
| `ipv4.dhcp` | `true` DHCP / `false` 고정 | `true` |
| `ipv4.manual[].address` | IPv4 주소 | |
| `ipv4.manual[].prefixLength` | 0~32 (24 = 255.255.255.0) | 24 |
| `ipv6.dhcp` | `Auto` / `Stateful` / `Stateless` / `Off` | `Auto` |
| `ipv6.acceptRouterAdvert` | 라우터 광고(SLAAC) 받기 | `true` |
| `ipv6.manual[]` | IPv6 주소와 `prefixLength` 0~128 | `[]` |
| `mtu` | MTU | 1500 |
| `ipv4Live`, `ipv6Live`, `hwAddress` | 조회 전용 (지금 실제로 쓰는 값) | |

**게이트웨이·DNS·호스트 이름** (모두 `GET` User, `PUT`/`PATCH` Operator)

| 요청 | 본문 예 | 값 범위 |
| --- | --- | --- |
| `/device/network/gateway` | `{"ipv4Address": ["192.168.0.1"], "ipv6Address": []}` | 올바른 IPv4·IPv6 주소 |
| `/device/network/dns` | `{"fromDHCP": false, "dnsManual": [{"type": "IPv4", "ipv4Address": "8.8.8.8"}], "searchDomain": []}` | `type`: `IPv4` / `IPv6`, 주소 형식 |
| `/device/network/hostname` | `{"name": "cam-lobby"}` | 1~63자, 영문·숫자·`-` |

### 7.2 서비스 포트

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/network/protocols` | User |
| `PUT` / `PATCH /api/v1/device/network/protocols` | Administrator |

응답과 요청 형식:

```json
[
  { "name": "HTTP", "enabled": true, "port": [80] },
  { "name": "HTTPS", "enabled": true, "port": [443] },
  { "name": "RTSP", "enabled": true, "port": [554] }
]
```

| 필드 | 값 범위 |
| --- | --- |
| `name` | `HTTP` / `HTTPS` / `RTSP` (다른 이름은 `ServiceNotSupported`) |
| `enabled` | 켜기 |
| `port` | 1~65535. 서비스끼리, RTSPS 포트와 겹치지 않게 정하십시오. SSH 포트(7.9절)와 같으면 SSH가 꺼져 있어도 `400`(`port: 2222 is the SSH port`, v0.9.8-5eae135부터) |

### 7.3 IP 필터·장치 검색

| 요청 | 권한(조회 / 변경) |
| --- | --- |
| `GET` / `PUT` / `PATCH /api/v1/device/network/ipfilter` | Operator / Administrator |
| `GET` / `PUT /api/v1/device/network/discovery` | User / Operator |

`ipfilter` 응답과 요청 예:

```json
{ "enabled": true, "type": "Allow", "ipv4Address": [ { "address": "192.168.0.0", "prefixLength": 24 } ], "ipv6Address": [], "macAddress": [] }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `enabled` | 필터 켜기 | `false` |
| `type` | `Allow`(목록만 허용) / `Deny`(목록 차단) | `Deny` |
| `ipv4Address[]` | `address` IPv4, `prefixLength` 0~32 | `[]` |
| `ipv6Address[]` | `address` IPv6, `prefixLength` 0~128 | `[]` |

요청을 보낸 PC 주소가 막히는 설정은 거부됩니다 (`400 SelfLockout`).

`discovery` 응답:

```json
{ "mode": "Discoverable", "ipSearch": true, "upnp": true, "zeroConfiguration": true, "mdnsName": "MK-5535-D21559.local", "zeroConfAddresses": ["169.254.109.174"] }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `mode` | `Discoverable` / `NonDiscoverable` (ONVIF WS-Discovery 응답) | `Discoverable` |
| `ipSearch` | 장치 검색 툴(M 프로토콜) 응답 | `true` |
| `upnp` | UPnP(SSDP) 알림 | `true` |
| `zeroConfiguration` | 링크 로컬 주소(169.254.x.x)와 mDNS | `true` |
| `mdnsName`, `zeroConfAddresses` | 조회 전용. 호스트 이름이 기본값(모델 id)이면 `mdnsName`에 MAC 끝 6자리가 붙음(v0.9.6부터) | |

### 7.4 IEEE 802.1X

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/network/dot1x` | Administrator |
| `GET /api/v1/device/network/dot1x/status` | User |
| `PUT /api/v1/device/network/dot1x` | Administrator |

응답:

```json
{
  "enabled": false,
  "eapMethod": "PEAP",
  "phase2": "MSCHAPV2",
  "identity": "",
  "anonymousId": "",
  "hasPassword": false,
  "caCert": "",
  "caCertInfo": [],
  "clientCertInfo": [],
  "hasClientKey": false,
  "methods": { "PEAP": ["MSCHAPV2", "GTC"], "TTLS": ["MSCHAPV2", "PAP"], "TLS": [], "MD5": [] },
  "status": { "state": "Disabled", "eapState": "", "method": "", "detail": "" }
}
```

요청 예 (PEAP):

```json
{ "enabled": true, "eapMethod": "PEAP", "phase2": "MSCHAPV2", "identity": "cam01", "password": "<비밀번호>", "caCert": "-----BEGIN CERTIFICATE-----\n..." }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `eapMethod` | `PEAP` / `TTLS` / `TLS` / `MD5` | `PEAP` |
| `phase2` | PEAP: `MSCHAPV2` / `GTC`, TTLS: `MSCHAPV2` / `PAP` | `MSCHAPV2` |
| `identity` | 253자 이하, 켜면 필수 | |
| `anonymousId` | 253자 이하 | |
| `password` | 256자 이하. TLS가 아니면 필수. 빈 값은 저장된 값 유지 | |
| `caCert`, `clientCert` | PEM 인증서, 64 KB 이하 | |
| `clientKey` | PEM 개인키 (`clientCert`와 짝). TLS는 인증서·키 필수 | |
| `pkcs12` | `.p12`/`.pfx` 파일을 base64로, 64 KB 이하 (인증서·키 대신) | |
| `keyPassphrase` | 개인키·`.p12`/`.pfx` 암호 | |
| `clearClient` | `true`이면 클라이언트 인증서·키 삭제 | |

`status.state`: `Disabled` / `Starting` / `Connecting` / `Authenticated` / `Failed` / `NoAuthenticator`(스위치가 802.1X를 쓰지 않음)

### 7.5 DDNS

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/ddns` | Administrator |
| `PUT /api/v1/device/ddns` | Administrator |
| `POST /api/v1/device/ddns/update` | Administrator (지금 갱신) |

응답 (일부):

```json
{
  "enabled": false,
  "provider": "dyndns2",
  "server": "", "hostname": "", "username": "",
  "hasPassword": false, "hasToken": false,
  "intervalSec": 600,
  "ipSource": "interface",
  "ipv6": false,
  "status": { "ok": false, "ipv4": "", "ipv6": "", "lastAttempt": 0, "lastSuccess": 0, "message": "" },
  "providers": [
    { "id": "dyndns2", "name": "DynDNS v2 (Dyn, No-IP, ...)", "ipv6": true, "fields": [ { "name": "server", "label": "Server", "required": true, "secret": false, "default": "members.dyndns.org" }, "..." ] },
    { "id": "duckdns", "name": "Duck DNS", "ipv6": true, "fields": [ "..." ] },
    { "id": "custom-url", "name": "Custom URL", "ipv6": true, "fields": [ "..." ] }
  ]
}
```

요청 예 (Duck DNS):

```json
{ "enabled": true, "provider": "duckdns", "hostname": "mycam", "token": "<토큰>", "intervalSec": 600 }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `provider` | `dyndns2` / `duckdns` / `custom-url` | `dyndns2` |
| 필수 필드 | dyndns2: `server`, `hostname`, `username`, `password` / duckdns: `hostname`, `token` / custom-url: `server`(갱신 URL, `{host}` `{ip}` `{ip6}` `{user}` `{password}` `{token}` 치환) | |
| `intervalSec` | 60 이상 (갱신 주기, 초) | 600 |
| `ipSource` | `interface`(장치 주소) 또는 공인 IP를 알려 주는 `http(s)://` URL | `interface` |
| `ipv6` | IPv6 주소도 갱신 | `false` |
| `password`, `token` | 빈 값은 저장된 값 유지. 지우려면 `clearPassword` / `clearToken`을 `true`로 | |

### 7.6 MQTT

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/mqtt/brokers` | Administrator |
| `PUT /api/v1/mqtt/brokers` | Administrator |

요청 (응답 `{}`):

```json
{
  "brokers": [
    { "address": "mqtts://broker.example.com:8883", "topicPrefix": "site1/cam01", "qos": 1, "userName": "cam01", "password": "<비밀번호>", "caCert": "", "publishFilter": "", "publishMetadata": false }
  ]
}
```

응답:

```json
{
  "supported": true,
  "max": 2,
  "brokers": [
    {
      "address": "mqtts://broker.example.com:8883", "topicPrefix": "site1/cam01", "qos": 1, "userName": "cam01",
      "hasPassword": true, "caCert": "", "publishFilter": "", "publishMetadata": false,
      "state": { "status": "Connecting", "error": "", "published": 0, "dropped": 0 }
    }
  ]
}
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `brokers` | 최대 2개. 전체 목록을 보냄 | |
| `address` | `mqtt://호스트[:포트]` 또는 `mqtts://호스트[:포트]` (IPv6는 `[주소]`). 포트 1~65535, 생략 시 1883 / 8883 | |
| `topicPrefix` | 1~128자, `#` `+` 금지 (필수) | |
| `qos` | 0 / 1 / 2 | 0 |
| `userName` | 64자 이하 | |
| `password` | 128자 이하. 빈 값이면 주소·사용자가 같을 때 저장된 값 유지 | |
| `caCert` | `mqtts://`일 때 서버 검증용 PEM 인증서, 64 KB 이하. 빈 값은 암호화만 하고 검증하지 않음 | |
| `publishFilter` | 보낼 이벤트 토픽(`\|` 구분). 빈 값은 전부 | `""` |
| `publishMetadata` | AI 객체 메타데이터도 발행(`<접두사>/VideoAnalytics`). 객체 스냅샷이 있으면 객체마다 `ImageRef`(이미지 주소)가 붙음 | `false` |
| `state.status` | 조회 전용: `Connected` / `Connecting` / `Offline` | |

### 7.7 시간

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/time` | User |
| `PUT /api/v1/device/time` | Administrator |
| `POST /api/v1/device/time/ntp-sync` | Administrator (지금 NTP 동기화) |
| `GET /api/v1/device/ntp` | User |
| `PUT` / `PATCH /api/v1/device/ntp` | Operator |

`time` 응답:

```json
{
  "dateTimeType": "NTP",
  "timeZone": "KST-9",
  "effectiveTimeZone": "KST-9",
  "daylightSavings": false,
  "dst": false,
  "utc": 1796809421,
  "localTime": "2026-12-09T18:43:41",
  "utcOffsetMinutes": 540,
  "ntp": { "enabled": true, "server": "pool.ntp.org", "servers": ["pool.ntp.org"], "address": "23.165.68.42", "stratum": 2, "offsetMs": 19, "delayMs": 36, "lastAttempt": 1796809178, "lastSync": 1796809178, "error": "" }
}
```

`PUT /device/time` 요청 예 (응답 `{}`):

```json
{ "dateTimeType": "Manual", "timeZone": "KST-9", "localTime": "2026-12-09T18:30:00" }
```

```json
{ "dateTimeType": "NTP", "timeZone": "KST-9" }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `dateTimeType` | `NTP` / `Manual` | `NTP` |
| `timeZone` | POSIX TZ 문자열, 64자 미만 (예: 한국 `KST-9`, 일본 `JST-9`, 미국 동부 `EST5EDT,M3.2.0,M11.1.0`) | `KST-9` |
| `daylightSavings` | 서머타임 적용 (`timeZone`에 서머타임 규칙이 있을 때) | `false` |
| `utc` | `Manual`일 때 epoch 초, 2000~2100년 | |
| `localTime` | `Manual`일 때 `YYYY-MM-DDTHH:MM:SS` (새 시간대 기준). `utc`가 있으면 무시 | |
| `effectiveTimeZone`, `dst`, `utcOffsetMinutes`, `ntp` | 조회 전용 | |

`ntp` 응답과 요청:

```json
{ "fromDHCP": false, "ntpManual": ["pool.ntp.org", "time.google.com"] }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `fromDHCP` | DHCP가 주는 NTP 서버 사용 | `false` |
| `ntpManual` | NTP 서버 이름·주소 목록 | `["pool.ntp.org"]` |

### 7.8 HTTPS 인증서

웹(HTTPS)과 RTSPS에 쓰는 인증서입니다(v0.9.8-0ad9e11부터).

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/network/https-certificate` | Administrator |
| `PUT /api/v1/device/network/https-certificate` | Administrator (인증서 교체) |
| `DELETE /api/v1/device/network/https-certificate` | Administrator (새 자체 서명 인증서로 되돌림) |

응답:

```json
{
  "selfSigned": true,
  "subject": "CN=mkin_cam",
  "issuer": "CN=mkin_cam",
  "notBefore": "2026-12-24T01:00:00Z",
  "notAfter": "2036-12-21T02:00:00Z",
  "names": [],
  "key": "EC P-256",
  "sha256": "3A:5F:...",
  "chain": 0
}
```

| 필드 | 설명 |
| --- | --- |
| `selfSigned` | 장치가 만든 자체 서명 인증서이면 `true` |
| `names` | 인증서의 이름·IP 주소(SAN) |
| `key` | 키 종류 (`EC P-256`, `RSA 2048` 등). 개인키는 돌려주지 않음 |
| `chain` | 함께 저장된 중간 인증서 수 |
| `applied` | `PUT`·`DELETE` 응답에만 있음. `true`이면 재부팅 없이 적용, `false`이면 재부팅 후 적용 |

요청 예 (PEM):

```json
{ "cert": "-----BEGIN CERTIFICATE-----\n...", "key": "-----BEGIN PRIVATE KEY-----\n...", "keyPassphrase": "" }
```

| 필드 | 값 범위 |
| --- | --- |
| `cert` | PEM 인증서. 중간 인증서와 개인키가 함께 있어도 됨 |
| `key` | PEM 개인키. `cert`에 들어 있으면 생략 |
| `pkcs12` | `.p12`/`.pfx` 파일을 base64로, 64 KB 이하 (`cert`·`key` 대신) |
| `keyPassphrase` | 개인키·`.p12`/`.pfx` 암호 (있을 때) |

- 키는 RSA 2048~4096, EC P-256·P-384만 받습니다. 키가 인증서와 짝이 맞지 않거나 TLS 서버용이 아닌 인증서는 `400`과 이유를 돌려주고 쓰던 인증서를 그대로 둡니다. 만료된 인증서는 거부하지 않습니다.
- `PUT`·`DELETE`는 바뀐 인증서 정보를 돌려준 뒤 웹 서버를 다시 시작하므로 HTTPS 연결이 2~3초 끊깁니다. RTSPS는 새 연결부터 새 인증서를 씁니다.
- 설정 백업에는 들어가지 않습니다. 전체 또는 `network` 공장 초기화(8.2절)를 하면 자체 서명 인증서로 돌아갑니다.

### 7.9 SSH

유지보수용 원격 셸을 켜고 끕니다(v0.9.8-5eae135부터). 기본은 꺼짐입니다.

| 요청 | 권한 |
| --- | --- |
| `GET /api/v1/device/ssh` | Administrator |
| `PUT /api/v1/device/ssh` | Administrator |

응답:

```json
{ "enabled": false, "running": false, "developmentMode": false, "user": "admin", "port": 2222 }
```

`PUT` 요청 예 (응답은 바뀐 상태로 `GET`과 같음):

```json
{ "enabled": true, "port": 2222 }
```

| 필드 | 값 범위 | 기본값 |
| --- | --- | --- |
| `enabled` | 켜기. `PUT`에 항상 필요 | `false` |
| `port` | 1~65535. 생략하면 그대로 둠. HTTP·HTTPS·RTSP·RTSPS 포트(꺼진 서비스 포함)와 8000, 8080, 49152는 `400 InvalidArgVal` | 2222 |
| `running` | 조회 전용. SSH 서버가 실제로 동작하는지 | |
| `user` | 조회 전용. 로그인 아이디(최고관리자) | |
| `developmentMode` | 조회 전용. 개발용 장비인지. 개발용 장비는 `enabled`의 기본값이 `true` | |

- 바로 적용됩니다. 켜거나 포트를 바꿀 때 시작하지 못하면 오류를 돌려주고 저장하지 않으며, 이전 상태로 돌아갑니다. 켠 채로 포트를 바꿔도 열려 있는 접속은 유지되고, 끄면 열려 있는 접속도 끊깁니다.
- 로그인은 최고관리자의 아이디와 비밀번호만 받습니다(`ssh -p 2222 admin@<IP>`). 비밀번호를 바꾸면 SSH에도 적용됩니다. 초기 비밀번호를 정해야 하는 장비는 정하기 전까지 켜지지 않습니다.
- sftp 서버가 없으므로 파일은 `scp -O -P 2222`로 복사합니다. 포트 포워딩은 지원하지 않습니다.
- IP 필터(7.3절)는 SSH에도 적용되고, 로그인 잠금(4.4절)은 적용되지 않습니다.
- `network` 공장 초기화(8.2절)를 하면 기본값으로 돌아갑니다. 바꾸면 감사기록에 `SSH access setting changed`가 남습니다.

## 8. 시스템

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/system/status` | User | 가동 시간, CPU·메모리·네트워크, 워치독 |
| `GET /api/v1/system/status/history` | User | 최근 CPU·메모리·네트워크·스트림 기록 |
| `GET /api/v1/system/clients` | User | 접속 중인 클라이언트 |
| `GET /api/v1/system/watchdog/report` | Administrator | 워치독 진단 보고서 (v0.9.8-5eae135부터) |
| `POST /api/v1/system/reboot` | Administrator | 재부팅 |
| `GET` / `POST /api/v1/system/factory-default` | Administrator | 공장 초기화 |
| `GET` / `POST /api/v1/system/firmware` | Administrator | 펌웨어 정보·업그레이드 |
| `POST /api/v1/system/backup` | Administrator | 설정 백업 |
| `POST /api/v1/system/restore` | Administrator | 설정 복원 |
| `GET /api/v1/system/auditlog` | Administrator | 감사기록 |
| `DELETE /api/v1/system/auditlog` | Administrator | 감사기록 전체 삭제 |
| `GET /api/v1/system/auditlog/download` | Administrator | 감사기록 CSV |
| `GET` / `DELETE /api/v1/system/alerts` | Administrator | 웹 화면 알림(로그인 잠금 등) 조회·지우기 |

### 8.1 상태

`status` 응답:

```json
{
  "uptimeS": 86400.5,
  "monotonicMs": 86400512,
  "load": [0.42, 0.38, 0.35],
  "cpu": { "cores": 2, "total": 17280000, "idle": 12096000 },
  "memory": { "totalKb": 251904, "availableKb": 131072, "freeKb": 65536, "buffersKb": 4096, "cachedKb": 61440 },
  "process": { "rssKb": 20480, "threads": 25 },
  "network": [ { "name": "eth0", "up": true, "ipv4": "192.168.0.100", "speedMbps": 100, "rxBytes": 123456789, "txBytes": 987654321, "rxPackets": 1234567, "txPackets": 2345678, "rxErrors": 0, "txErrors": 0 } ],
  "watchdog": { "running": true, "armed": true, "lastReset": null, "report": false }
}
```

`cpu`·네트워크 값은 누적값입니다. 두 번 조회해 차이로 사용률을 구하십시오.

`watchdog.report`가 `true`이면 워치독이 이상을 발견했을 때 남긴 진단 보고서가 있습니다(v0.9.8-5eae135부터). `GET /system/watchdog/report`(Administrator)로 텍스트 파일(`<모델 id>_watchdog_report.txt`)을 받습니다. 이상의 원인, ONVIF·RTSP 서버 상태, 스레드, 메모리, 최근 로그 최대 200줄이 들어 있습니다. 다음 이상 때 새 보고서로 바뀌며, 보고서가 없으면 `404 NoEntity`입니다.

`status/history` 응답 (2초 간격 최근 값):

```json
{
  "periodMs": 2000,
  "system": { "cpu": [null, 0.75, 0.58], "memory": [33.5, 33.6, 33.6], "rxBps": [null, 88616.0, 831228.4], "txBps": [null, 166244.0, 66390.8] },
  "streams": [ { "token": "VideoEncoderConfig_0", "fps": [29.5, 29.97, 29.99], "kbps": [6348.9, 6751.9, 6755.3] } ]
}
```

`clients` 응답:

```json
{
  "now": 1796810482,
  "clients": [
    { "kind": "Web", "transport": "HTTPS", "user": "admin", "address": "192.168.0.10", "detail": "-", "since": 1796810474, "lastSeen": 1796810482 },
    { "kind": "RTSP", "transport": "TCP", "user": "admin", "address": "192.168.0.20", "detail": "Profile_1", "since": 1796809180, "lastSeen": 1796810480 }
  ]
}
```

`kind`: `Web` / `RTSP` / `ONVIF`

### 8.2 재부팅·공장 초기화

`POST /system/reboot` — 본문 없음, 응답 `{}`. 약 2초 뒤 재부팅합니다.

`GET /system/factory-default` 응답:

```json
{ "categories": ["network", "users", "system", "media", "imaging", "ptz", "recording", "event"] }
```

`POST /system/factory-default` 요청 (응답 `{}`, 약 2초 뒤 초기화하고 재시작):

```json
{ "categories": ["media", "imaging"] }
```

| 필드 | 값 범위 |
| --- | --- |
| `categories` | `network`(네트워크, SSH, 업로드한 HTTPS 인증서 포함) / `users`(사용자) / `system`(날짜·시간·언어·전면 LED) / `media`(영상·오디오) / `imaging`(영상 조정) / `ptz` / `recording`(녹화) / `event`(이벤트·AI·오디오 감지·오디오 파일·오디오 스케줄). 생략하거나 빈 목록은 **전부**. 생산 모드 장비에서는 고른 항목에 `users`가 항상 더해짐(v0.9.4부터, 이전은 항상 전부) |

> ⚠️ `network`를 초기화하면 IP가 DHCP로 돌아가고, `users`를 초기화하면 admin 비밀번호가 공장 비밀번호(OEM 초기 비밀번호 또는 `1234`)로 돌아갑니다. OEM 프로파일로 변경 강제를 켠 제품은 초기 비밀번호를 다시 정해야 합니다.

### 8.3 펌웨어

`GET /system/firmware` 응답:

```json
{ "model": "MK-5535", "version": "0.9.8-5eae135", "status": { "state": "Idle", "progress": 0, "message": "", "version": "" } }
```

`POST /system/firmware` — 본문에 `.mkfw` 파일을 그대로 보냅니다 (최대 64 MB).

```bash
curl -k --digest -u admin:<비밀번호> --data-binary @MK-E-CAM-v0.9.8-5eae135.mkfw -H 'Content-Type: application/octet-stream' https://192.168.0.100/api/v1/system/firmware
```

장치는 파일을 다 받은 뒤 서명·해시를 확인하고 플래시에 쓴 다음 응답합니다(약 9.5 MB 기준 업로드부터 약 15초). 성공하면 약 2초 뒤 재부팅합니다.

```json
{ "rebooting": true, "version": "0.9.8-0ad9e11", "oem": false }
```

`oem`은 OEM 파일을 함께 적용했는지입니다(v0.9.8-0ad9e11부터).

실패하면 `400`과 이유를 돌려주고 기존 펌웨어를 그대로 둡니다. 예: `firmware: bad signature`, `firmware: for model ...`(다른 모델용), `firmware: not a firmware file (.mkfw)`, `firmware: file size does not match (incomplete upload?)`. 다른 업로드가 진행 중이면 `409 Busy`, 파일이 64 MB를 넘으면 `413 TooLarge`, 장치의 데이터 파티션에 저장할 공간이 없으면 `507 NoSpace`입니다(v0.9.4부터).

#### OEM 파일과 함께 올리기

`POST /system/firmware?oem=<바이트 수>` — 본문은 `.mkfw` 바로 뒤에 OEM 파일(JSON / XML)을 이어 붙인 것이고, `oem`은 OEM 파일의 크기입니다(v0.9.8-0ad9e11부터). 재부팅 한 번으로 둘 다 적용합니다.

```bash
cat MK-E-CAM-v0.9.8-0ad9e11.mkfw oem.json | curl -k --digest -u admin:<비밀번호> --data-binary @- -H 'Content-Type: application/octet-stream' "https://192.168.0.100/api/v1/system/firmware?oem=$(stat -c %s oem.json)"
```

- 둘 다 검사를 통과해야 적용합니다. 하나라도 거부되면 `400`과 이유를 돌려주고 둘 다 적용하지 않습니다. OEM 파일 오류는 `OemInvalid: …`로 나옵니다.
- OEM 파일은 **지금 실행 중인 펌웨어**가 검사합니다. 새 펌웨어에서 처음 생긴 키가 있으면 거부되므로 펌웨어를 먼저 올리십시오.
- 이 기능이 없는 이전 펌웨어는 `firmware: file size does not match`로 거부하고 아무것도 바꾸지 않습니다. 펌웨어를 먼저 따로 올리십시오.
- OEM 파일만 올릴 때는 `oem` 없이 본문에 OEM 파일을 그대로 보냅니다([OEM 프로파일 가이드](../oem/) 4.1).

#### 진행 상태

진행 중에는 다른 요청으로 `GET /system/firmware`를 조회해 `status`를 볼 수 있습니다. 업그레이드 중에는 다른 API가 `503`을 돌려주고 RTSP 새 연결을 받지 않습니다.

| `status.state` | 뜻 |
| --- | --- |
| `Idle` | 대기 |
| `Verifying` | 서명·해시 확인 중 (`progress` 0~100, `message`에 부분 이름) |
| `Writing` | 플래시 기록 중 (`progress` 0~100) |
| `Ready` | 기록 완료, 재부팅하면 적용 |
| `Failed` | 실패 (`message`에 이유) |

### 8.4 설정 백업·복원

`POST /system/backup` 요청:

```json
{ "password": "<백업 비밀번호, 8자 이상>" }
```

응답은 백업 JSON입니다 (`Content-Disposition: attachment; filename="MK-E5535_20261209-190500.mkbackup.json"`, v0.9.2부터 하드웨어 모델명, 이전은 `MK-5535_...`). 비밀번호 같은 비밀값은 백업 비밀번호로 암호화돼 있습니다.

```json
{
  "format": "mkin_cam-backup",
  "version": 1,
  "model": "MK-5535",
  "firmware": "v0.2.0-d6c8ca9",
  "created": "2026-12-09T10:11:12Z",
  "kdf": { "alg": "PBKDF2-SHA256", "iterations": 50000, "salt": "aTr7iMQyEPQjOlvr2nSRAQ==" },
  "check": "...",
  "documents": { "actions": {}, "ai": {}, "analytics": {}, "ddns": {}, "device": {}, "deviceio": {}, "imaging": {}, "media": {}, "mqtt": {}, "ptz": {}, "recording": {} }
}
```

`POST /system/restore` 요청:

```json
{ "backup": { "...": "백업 JSON 그대로" }, "password": "<백업 비밀번호>" }
```

응답은 `{"rebooting": true}`이며 약 2초 뒤 재부팅합니다.

| 오류 code | 뜻 |
| --- | --- |
| `BackupPasswordTooShort` | 백업 비밀번호가 8자 미만 |
| `BackupWrongPassword` | 복원 비밀번호가 틀림 |
| `BackupModelMismatch` | 다른 모델의 백업 |
| `BackupNewerSchema` | 더 새 펌웨어의 백업 |
| `BackupInvalid` | 백업 파일이 아님 |

### 8.5 감사기록

`GET /system/auditlog?q=&from=&to=&offset=&limit=`

| 쿼리 | 값 | 기본값 |
| --- | --- | --- |
| `q` | 찾을 글자 (사용자, 내용) | |
| `from`, `to` | `YYYY-MM-DD` 또는 `YYYY-MM-DD HH:MM:SS` (장치 시간). `to`에 날짜만 쓰면 그날 끝까지 | |
| `offset` | 건너뛸 개수 (숫자) | 0 |
| `limit` | 가져올 개수, 최대 1000 (숫자) | 100 |

응답 (최신 순):

```json
{
  "total": 7,
  "entries": [
    { "time": "2026-12-09 19:01:14", "who": "192.168.0.10/admin", "what": "Changed own password" },
    { "time": "2026-12-09 19:01:13", "who": "system", "what": "System started: firmware v0.2.0-d6c8ca9, model MK-5535" }
  ]
}
```

`/auditlog/download`는 같은 내용을 CSV 파일로 돌려줍니다.

`DELETE /system/auditlog`는 감사기록을 모두 지웁니다(v0.9.7부터, 응답 `{}`). 되돌릴 수 없으므로 필요하면 먼저 CSV로 받아 두십시오. 지운 요청 자체가 `System log cleared`로 첫 기록이 되며, 웹 화면 알림 등 다른 기록은 그대로입니다. 웹 화면에는 이 기능이 없습니다.

같은 `who`의 같은 내용이 되풀이되는 기록(웹·ONVIF 로그인 실패, 거부된 요청, RTSP 스트림 시작·종료)은 첫 건만 바로 남고, 이후 10분 동안의 반복은 `"<내용> - repeated 12 times, 10:01:05 to 10:10:58"` 한 줄로 남습니다(v0.9.1부터). RTSP는 `RTSP stream started: Profile_1 (TCP)` / `RTSP stream ended: ...`(웹 실시간 보기 같은 WebSocket 스트림은 v0.9.8부터 남기지 않음), ONVIF 인증 실패는 `ONVIF sign-in failed (<동작>)`입니다. 사용자 이름 없이 보낸 ONVIF 요청(HTTP Digest의 첫 요청)은 실패로 남기지 않습니다(v0.9.7부터). 네트워크 케이블이 끊기거나 다시 연결되면 `system`의 `Network link down (eth0)` / `Network link up (eth0, 100 Mbps full duplex)`로 남습니다(v0.9.6부터).

## 9. ONVIF

NVR·VMS 연동에는 이 API 대신 ONVIF를 쓰는 것이 표준입니다. MK 시리즈는 ONVIF Profile S·T·M을 지원합니다. 자세한 내용은 [ONVIF 연동 매뉴얼](../onvif/)을 보십시오.

| 항목 | 값 |
| --- | --- |
| 장치 서비스 | `http://<IP>/onvif/device_service` |
| 인증 | WS-UsernameToken 또는 HTTP Digest (같은 사용자 목록) |
| 검색 | WS-Discovery (UDP 3702) |

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.09 | 최초 작성 |
| v1.01 | 2026.12.10 | 요청·응답 예시와 필드 값 범위 추가 |
| v1.02 | 2026.12.11 | ONVIF 연동 매뉴얼 링크, 프라이버시 마스크 최대 32개, OSD 글자 크기 32~100, 저속 셔터 x8까지 |
| v1.03 | 2026.12.12 | 펌웨어 v0.5.0 반영: AI 객체 크기(픽셀)·제외 영역·객체 스냅샷 설정, 객체 스냅샷 API, 이벤트·MQTT `ImageRef`, 회전 90°, 화질·모션 기본값, `wdrMode` LINE HDR 미적용 |
| v1.04 | 2026.12.15 | 펌웨어 v0.7.0 반영: RTSP Digest realm `mkin`, 컬러 저조도 보정 `ext.lowlight`·`options.lowlight`, 프라이버시 마스크 최대 4개, 영상에 객체 박스 표시 `videoBoxes`·`ai/models.videoBoxes`, MK-2525·MK-3590 60fps |
| v1.05 | 2026.12.17 | 펌웨어 v0.8.0 반영: 오디오 파일 `/audio/clips`·`/audio/play`·`/audio/stop`, 오디오 감지 `/audio-detection`, 비명 감지 이벤트 `tns1:RuleEngine/AudioDetector/Class`, 이벤트 동작 `audioActions`, AI 규칙 모션 감지 연동 `*Motion`, 로그인 보안 기본값 꺼짐, 공장 초기화 `event`에 오디오 감지·오디오 파일 포함 |
| v1.06 | 2026.12.17 | 펌웨어 v0.9.0 반영: 장치 정보 필드(제품명 `MK-CAM_V100`, 하드웨어 모델명 `MK-E5535`, 펌웨어 버전 앞 `v` 없음), `/capabilities`의 `deviceName`, 장치 이름 기본값, 프로파일 추가·삭제와 추가 프로파일의 RTSP 주소(5.1) |
| v1.07 | 2026.12.17 | 펌웨어 v0.9.1 반영: 영상 소스 `sysFreq`(시스템 주파수 50/60Hz)와 `/capabilities`의 fps 값, `imaging/options`의 `lineHdr`와 `wdrMode` 라인 HDR(MK-2532), 감사기록 반복 집계 |
| v1.08 | 2026.12.18 | 펌웨어 v0.9.2 반영: 영상 조정 `ext` 표 다시 작성(저조도 구간 `shpAgc*`·`shpBig*`·`shpSmall*`·`lowAgc*`·`lowSat*`·`lowBrt*`, `gammaDay`·`gammaNight`, `aceStrength`·`aceBrightness`, `highlightSupLevel`·`edgeSuppression`·`edgeSuppressionWdr`, 기본값은 MK-5535 공장 기본값), `ext.lowlight`·`options.lowlight`·`live.lowlight` 삭제, `options`의 `agcRange`·`agcMax`·`shpBand`, `status`의 `live.agcPercent`, 백업 파일 이름은 하드웨어 모델명. 개정 이력을 문서 끝으로 옮김 |
| v1.09 | 2026.12.18 | 대상 표기를 'MK 시리즈 IP 카메라'로 통합, 모델명은 모델 구분이 필요한 곳(모델별 사양·기본값·예시)에만 남김 |
| v1.10 | 2026.12.19 | 출시 예정 모델 MK-2625 60fps 표기 |
| v1.11 | 2026.12.19 | 영상 인코더 값 범위를 펌웨어에 맞춤: 모든 스트림 H264·H265·JPEG, 비트레이트 64~16384, 해상도 전체 목록, 인코더 용량·JPEG 1개 제한(`PUT`에서 검사) |
| v1.12 | 2026.12.22 | 펌웨어 v0.9.7 이후(c4040f1) 반영: 제품명 `MK-E-CAM_V100`, 감사기록 전체 삭제 `DELETE /system/auditlog`, `smartBackground`(5.2), `ext.awbGainR`·`awbGainG`·`awbGainB`(`colorSaturation`은 영상에 쓰지 않음), `live.extInput`·`extInputGpio`, `edgeSuppression` 기본값 20과 MK-2525·MK-2625 기본값(5.5), `maxSessions` 최대·기본 16(MK-2625·MK-5655 12)과 `hardware.rtspMaxSessions`, `storage.spaceKnown`, `firmwareHash`는 설치한 패키지 파일의 SHA-512, 업로드 `507 NoSpace`, `mdnsName`의 MAC 끝 6자리, 생산 모드 공장 초기화. `/capabilities` 예의 스트림 값과 영상 조정 기본값을 펌웨어에 맞춤 |
| v1.13 | 2026.12.22 | 펌웨어 v0.9.8 반영: 스케줄 오디오 출력 `/audio/schedules`(6.7), 주야간 조도 센서 `ext.dnAdcThreshold`·`dnAdcMargin`·`dnAdcPolarity`(`dnExt*`는 삭제), `ext.irLed`의 뜻과 기본값 2, `options.irLedModeMax`·`live.extInputGpio` 삭제(5.5), WebSocket 스트림은 감사기록에 남기지 않음. MQTT QoS 2, CA 인증서를 비웠을 때의 동작 |
| v1.14 | 2026.12.23 | 펌웨어 v0.9.8-aa9c657 반영: 전면 LED `/device/leds`(6.8)와 `hardware.leds`, 이벤트 동작 `ledActions`(6.4), 주야간 스케줄 `ext.dnSchedule`·`dnDays`와 `live.schedule`, 포커스 한계 `/imaging/lens/focus-limit`(5.5), MK-8515 인코더 용량, ONVIF `Model`은 하드웨어 모델명 |
| v1.15 | 2026.12.24 | 펌웨어 v0.9.8-0ad9e11 반영: HTTPS 인증서 `/device/network/https-certificate`(7.8), 펌웨어와 OEM 파일 함께 올리기 `POST /system/firmware?oem=`와 응답의 `oem`(8.3), `network` 공장 초기화에 HTTPS 인증서 포함(8.2) |
| v1.16 | 2026.12.27 | 펌웨어 v0.9.8-5eae135 반영: SSH `/device/ssh`(7.9)와 포트 검사(2.2, 7.2), 워치독 진단 보고서 `GET /system/watchdog/report`와 `status`의 `watchdog.report`(8.1), `network` 공장 초기화에 SSH 포함(8.2) |
