---
title: MK 시리즈 HTTP API
description: MK 시리즈 카메라의 RTSP 영상, 스냅샷, SD 녹화 재생, 설정을 HTTP(JSON) API로 다루는 방법
---

# MK 시리즈 HTTP API

{::options toc_levels="2..3" /}

> 이 문서는 VMS, 관제 프로그램, 스크립트에서 **MK 시리즈**(MK-5535 / MK-3590 / MK-2525)의 영상을 받고, SD 녹화를 재생하고, 설정을 읽고 바꾸는 방법을 설명합니다.
>
> MK 시리즈는 `xxx.cgi?action=...` 형태의 CGI 대신 **JSON REST API**(`/api/v1/...`)를 씁니다. 웹 화면도 이 API만으로 동작하므로, 웹에서 할 수 있는 일은 모두 API로 할 수 있습니다. ONVIF와 같은 기능을 부르므로 웹·API·ONVIF의 설정과 동작이 같습니다.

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
| 인증서 | 장치가 만든 자체 서명 인증서. 클라이언트에서 인증서 검사를 끄거나(`curl -k`) 장치 인증서를 신뢰 목록에 넣으십시오 |
| 데이터 형식 | 요청·응답 모두 JSON (`Content-Type: application/json`, UTF-8) |
| 시간 형식 | 응답은 epoch 밀리초(`...Ms`)와 ISO 8601 UTC(`2026-12-09T09:30:00.000Z`). 요청의 시간 값은 둘 다 받음 |

기본 포트는 HTTP 80, HTTPS 443, RTSP 554, RTSPS 322이며 웹의 **설정 → 네트워크 → 서비스**에서 바꿀 수 있습니다.

### 1.2 인증

모든 API는 **HTTP Digest 인증**(RFC 7616)을 씁니다. Basic 인증은 받지 않습니다.

| 항목 | 값 |
| --- | --- |
| realm | `mkin_cam` |
| algorithm | `SHA-256`, `MD5` (장치가 두 방식을 모두 제시) |
| qop | `auth` |

계정은 웹·RTSP·ONVIF가 함께 쓰는 사용자 목록입니다. 권한은 3단계입니다.

| 권한 | 할 수 있는 일 |
| --- | --- |
| User | 영상·재생·설정 조회 (비밀값 제외) |
| Operator | User + 영상·이벤트·녹화 등 설정 변경 |
| Administrator | Operator + 사용자·네트워크 포트·보안·시스템(재부팅, 업그레이드 등) |

> ⚠️ 공장 초기 상태에서는 관리자 비밀번호를 먼저 바꿔야 합니다. 바꾸기 전에는 대부분의 API가 `403 PasswordChangeRequired`를 돌려줍니다(4.1절).

### 1.3 메서드

| 메서드 | 뜻 |
| --- | --- |
| `GET` | 조회 |
| `PUT` | 설정 전체를 보냄 (일부 설정은 보낸 필드만 바꿈. 각 항목 참고) |
| `PATCH` | 보낸 필드만 바꿈 (JSON Merge Patch). `PUT`과 `PATCH`를 함께 받는 설정에 표시 |
| `POST` | 동작 실행, 항목 추가 |
| `DELETE` | 항목 삭제 |

설정을 바꿀 때는 `GET`으로 현재 값을 받아 필요한 필드만 고쳐 `PUT`하거나, 바꿀 필드만 `PATCH`로 보내는 방법을 권합니다.

### 1.4 응답과 오류

성공하면 `200`과 JSON 본문(조회 결과, 또는 `{}`)을 돌려줍니다. 실패하면 아래 형식입니다.

```json
{ "error": { "code": "InvalidArgVal", "message": "..." } }
```

| HTTP | code 예 | 뜻 |
| --- | --- | --- |
| 400 | `InvalidArgVal` | 요청 값이 틀림 (JSON 형식, 범위 등) |
| 401 | — | 인증 필요 또는 실패 (Digest 응답 다시 계산) |
| 403 | `NotAuthorized` | 권한 부족 |
| 403 | `PasswordChangeRequired` | 초기 비밀번호를 먼저 바꿔야 함 |
| 404 | `NoEntity`, `NoProfile`, `ActionNotSupported` | 경로·항목이 없거나, 이 모델이 지원하지 않는 기능 |
| 405 | `MethodNotAllowed` | 경로는 있으나 메서드가 틀림 |
| 409 | `Busy` | 다른 작업(업로드 등) 진행 중 |
| 503 | `NotReady` 등 | 아직 준비되지 않음 (예: SD 카드 없음), 펌웨어 업그레이드 중 |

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
auth = HTTPDigestAuth("admin", "<비밀번호>")

info = requests.get(f"{cam}/device/info", auth=auth, verify=False).json()
print(info["model"], info["firmwareVersion"])
```

## 2. 실시간 영상 (RTSP)

### 2.1 스트림 주소

기본 프로파일은 3개입니다.

| 프로파일 | 기본 주소 | 기본 영상 |
| --- | --- | --- |
| `Profile_1` (메인) | `rtsp://<IP>/Profile_1` | H.264/H.265, 최대 2592×1944 |
| `Profile_2` (서브) | `rtsp://<IP>/Profile_2` | H.264/H.265, 최대 640×480 |
| `Profile_3` (JPEG) | `rtsp://<IP>/Profile_3` | MJPEG, 최대 640×480 |

- RTSP 포트를 554에서 바꿨다면 `rtsp://<IP>:<포트>/Profile_1` 형식입니다.
- 웹의 **RTSP 설정**에서 스트림별 경로를 바꿀 수 있습니다(예: `/stream1`). 바꾼 경로는 아래 API로 확인합니다.
- RTSP도 **Digest 인증**을 씁니다(realm `happytimesoft`). Basic 인증은 기본으로 꺼져 있습니다.

**프로파일의 RTSP 주소 조회:** `GET /api/v1/media/profiles/{프로파일}/stream`

```json
{
  "rtsp": "rtsp://192.168.0.100/Profile_1",
  "rtspPath": "/Profile_1",
  "websocket": "/rtsp-over-ws",
  "video": {
    "token": "VideoEncoderConfig_0",
    "encoding": "H264",
    "resolution": { "width": 2592, "height": 1944 },
    "rateControl": { "frameRateLimit": 30, "bitrateLimit": 2048, "constantBitRate": false },
    "govLength": 30,
    "profile": "High"
  }
}
```

### 2.2 전송 방식

| 방식 | 주소·방법 | 기본 |
| --- | --- | --- |
| RTP/UDP | `rtsp://<IP>/Profile_1` | 켜짐 |
| RTP/TCP (interleaved) | 같은 주소, 클라이언트에서 TCP 선택 | 켜짐 |
| RTSP over HTTP | `http://<IP>/Profile_1` (HTTP 터널, 80·443) | 켜짐 |
| RTSP over WebSocket | `wss://<IP>/rtsp-over-ws` | 켜짐 |
| RTSPS (TLS) | `rtsps://<IP>:322/Profile_1` | 꺼짐 |
| 멀티캐스트 | 스트림별 그룹 주소·포트·TTL | 꺼짐 |

켜고 끄기는 `GET` / `PUT /api/v1/device/rtsp-settings`(Administrator)로 합니다.

```json
{
  "requireAuth": true, "basicAuth": false,
  "udp": true, "tcp": true, "http": true, "websocket": true,
  "multicast": false, "rtsps": false, "rtspsPort": 322,
  "maxSessions": 20, "sessionTimeoutSec": 60, "rtpPortBase": 22000,
  "paths": { "Profile_1": "/stream1" }
}
```

### 2.3 오디오·메타데이터

| 항목 | 내용 |
| --- | --- |
| 오디오 | G.711 μ-law(PCMU) / A-law(PCMA), 8 kHz. 마이크를 켜면 RTSP에 오디오 트랙이 붙음 |
| 양방향 오디오 | ONVIF Profile T backchannel: `DESCRIBE`에 `Require: www.onvif.org/ver20/backchannel` |
| 메타데이터 | `Profile_1`에 `vnd.onvif.metadata` 트랙 — 이벤트, AI 객체 위치 |

### 2.4 스냅샷

| 주소 | 설명 |
| --- | --- |
| `GET http://<IP>/snapshot/{프로파일}` | JPEG 한 장. HTTP·HTTPS 모두 됨 (ONVIF `GetSnapshotUri`가 주는 주소) |
| `GET /api/v1/media/profiles/{프로파일}/snapshot` | 같은 JPEG |

둘 다 Digest 인증이 필요합니다.

```bash
curl -k --digest -u admin:<비밀번호> -o snap.jpg http://192.168.0.100/snapshot/Profile_1
```

## 3. SD 녹화 재생

SD 카드의 녹화는 **파일(녹화 단위)** 목록으로 찾고, HTTP로 받아 재생하거나 내려받습니다. 녹화 파일은 fragmented MP4(H.264/H.265, 오디오 G.711)입니다. RTSP 재생(ONVIF Profile G)은 지원하지 않습니다.

> 녹화 기능이 없는 모델에서는 `/recording...` API가 `404 ActionNotSupported`, SD 카드가 없거나 녹화가 시작되지 않았으면 `503 NotReady`입니다.

### 3.1 녹화 상태

`GET /api/v1/recording/status`

```json
{
  "recording": { "state": "Recording", "type": "Continuous", "currentId": "1796800000000", "codec": "avc1.640033", "error": "", "eventUntilMs": 0 },
  "storage": { "state": "Mounted", "path": "/mnt/sd", "totalBytes": 31000000000, "freeBytes": 12000000000, "recordingBytes": 18000000000, "count": 214, "oldestMs": 1796000000000, "newestMs": 1796800000000 },
  "sdcard": { "state": "Mounted", "disk": "mmcblk0", "fsType": "vfat", "sizeBytes": 31000000000 }
}
```

`recording.state`: `Disabled` / `Idle` / `Recording` / `Error`

### 3.2 녹화 찾기

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/recordings?from=&to=` | 기간 안의 녹화 목록 |
| `GET /api/v1/recordings/spans?type=` | 녹화가 있는 시간 구간 `[[startMs, endMs], ...]` (1분 안으로 이어진 녹화는 합침). `type`: `Continuous` / `Event` / 생략(전부) |
| `GET /api/v1/recordings/events?from=&to=` | 기간 안의 이벤트 녹화 원인 `[{ms, topic, source}]` |

`from`, `to`는 epoch 밀리초 또는 ISO 8601 UTC(`2026-12-09T00:00Z`)입니다.

```bash
curl -k --digest -u admin:<비밀번호> 'https://192.168.0.100/api/v1/recordings?from=2026-12-09T00:00Z&to=2026-12-10T00:00Z'
```

```json
{
  "available": true,
  "storage": { "...": "3.1절과 같음" },
  "recordings": [
    {
      "id": "1796803200000",
      "start": "2026-12-09T00:00:00.000Z", "end": "2026-12-09T00:05:00.000Z",
      "startMs": 1796803200000, "endMs": 1796803500000,
      "type": "Continuous",
      "size": 75231840,
      "recording": false
    }
  ]
}
```

- `type`: `Continuous`(상시·스케줄) / `Event`(이벤트·수동)
- `recording`: `true`이면 지금 기록 중인 파일

### 3.3 재생과 다운로드

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/recordings/{id}/media?t=<ms>` | 재생용 스트림: 초기화 세그먼트 + `t`(녹화 시작부터 밀리초)를 포함한 조각부터. 기록 중인 파일은 끝날 때까지 이어서 보냄 |
| `GET /api/v1/recordings/{id}/download` | 파일 전체를 MP4로 내려받기 |
| `DELETE /api/v1/recordings/{id}` | 녹화 삭제 (Operator) |

응답 헤더:

| 헤더 | 내용 |
| --- | --- |
| `Content-Type` | `video/mp4` |
| `X-Codec` | 코덱 문자열 (RFC 6381, 예: `avc1.640033`, `hvc1.1.6.L150.B0`). 브라우저 MSE `addSourceBuffer`에 그대로 씀 |
| `X-Start-Ms` | 녹화 시작 시각 (epoch ms) |

`media`의 응답은 그대로 브라우저 Media Source Extensions에 넣거나 파일로 저장해 일반 플레이어(VLC 등)로 재생할 수 있습니다.

```bash
curl -k --digest -u admin:<비밀번호> -o rec.mp4 https://192.168.0.100/api/v1/recordings/1796803200000/download
```

### 3.4 녹화 설정

`GET` / `PUT` / `PATCH /api/v1/recording/configuration` (변경은 Operator)

```json
{
  "enabled": true,
  "mode": "Event",
  "sourceProfile": "Profile_1",
  "triggerFilter": "tns1:RuleEngine/CellMotionDetector/Motion|tns1:Device/Trigger/DigitalInput",
  "postEventSec": 10,
  "schedule": "",
  "segmentSec": 300,
  "overwrite": true,
  "recordAudio": true
}
```

| 필드 | 내용 |
| --- | --- |
| `mode` | `Always`(상시) / `Schedule`(스케줄) / `Event`(이벤트) |
| `sourceProfile` | 녹화할 프로파일 (JPEG 프로파일은 녹화 불가) |
| `triggerFilter` | 이벤트 녹화를 시작할 이벤트 토픽, `|`로 구분 (6.2절 토픽 목록) |
| `schedule` | 168글자, 일요일 0시부터 한 시간에 한 글자, `1`=녹화. 빈 값은 모든 시간 |
| `segmentSec` | 파일 하나의 길이(초) |
| `overwrite` | 가득 차면 오래된 녹화부터 지움 (`false`면 정지) |

SD 카드 포맷: `POST /api/v1/recording/sdcard/format` (Administrator, 모든 녹화가 지워짐. 진행 상태는 `/recording/status`의 `sdcard`)

## 4. 장치·사용자

### 4.1 세션·비밀번호

| 요청 | 권한 | 설명 |
| --- | --- | --- |
| `GET /api/v1/session` | User | 로그인한 사용자 정보, 비밀번호 변경 필요 여부 |
| `PUT /api/v1/session/password` | User | 내 비밀번호 변경 `{"currentPassword": "...", "newPassword": "..."}` |
| `GET /api/v1/capabilities` | User | 모델이 지원하는 기능 (PTZ, 녹화, 오디오 등) |

비밀번호 규칙: 9~16자, 숫자·대문자·소문자·특수문자 각 1개 이상, 연속 문자·키보드 패턴·아이디와 같은 값 금지.

### 4.2 장치 정보

`GET /api/v1/device/info` / `PUT /api/v1/device/info`(장치 이름, Administrator)

```json
{
  "manufacturer": "MarkIn",
  "model": "MK-5535",
  "name": "MK-5535",
  "firmwareVersion": "v0.2.0-d6c8ca9",
  "serialNumber": "92e4bb90-....",
  "macAddress": "18:66:96:xx:xx:xx",
  "ipAddress": "192.168.0.100",
  "onvifVersion": "26.06"
}
```

### 4.3 사용자 관리 (Administrator)

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/device/users` | 사용자 목록 (비밀번호는 오지 않음) |
| `POST /api/v1/device/users` | 추가 `{"username": "viewer1", "password": "...", "userLevel": "User"}` |
| `PUT /api/v1/device/users/{이름}` | 권한·비밀번호 변경 |
| `DELETE /api/v1/device/users/{이름}` | 삭제 |

`userLevel`: `Administrator` / `Operator` / `User`. 사용자나 비밀번호가 바뀌면 그 사용자의 실시간 연결은 다시 인증해야 합니다.

## 5. 영상 설정

### 5.1 프로파일

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/media/profiles` | 프로파일 목록과 각 프로파일의 구성(영상 인코더, 오디오, PTZ, 분석, 메타데이터) |
| `GET /api/v1/media/profiles/{프로파일}` | 프로파일 하나 |

```json
[
  { "token": "Profile_1", "name": "Profile1",
    "configurations": { "videoSource": "VideoSourceConfig_0", "videoEncoder": "VideoEncoderConfig_0",
                        "audioSource": "AudioSourceConfig_0", "ptz": "PTZConfig_0",
                        "analytics": "VideoAnalytics_0", "metadata": "MetadataConfig_0" } },
  { "token": "Profile_2", "name": "Profile2", "configurations": { "videoEncoder": "VideoEncoderConfig_1", "...": "" } },
  { "token": "Profile_3", "name": "Profile3", "configurations": { "videoEncoder": "VideoEncoderConfig_2", "...": "" } }
]
```

### 5.2 영상 인코더

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/media/video-encoders` | 인코더 목록 |
| `GET /api/v1/media/video-encoders/{토큰}` | 인코더 하나 |
| `PUT /api/v1/media/video-encoders/{토큰}` | 변경 (Operator). **보낸 필드만 바뀜** |
| `GET /api/v1/media/video-encoders/{토큰}/options` | 고를 수 있는 코덱·해상도·FPS·비트레이트·GOP 범위 |
| `GET /api/v1/media/stream-stats` | 스트림별 실제 FPS·비트레이트 |

인코더 토큰: `VideoEncoderConfig_0`(메인), `_1`(서브), `_2`(JPEG)

```json
{
  "token": "VideoEncoderConfig_0",
  "encoding": "H265",
  "resolution": { "width": 2592, "height": 1944 },
  "rateControl": { "frameRateLimit": 30, "bitrateLimit": 4096, "constantBitRate": false },
  "govLength": 30,
  "profile": "Main",
  "quality": 5
}
```

| 필드 | 값 |
| --- | --- |
| `encoding` | `H264` / `H265` / `JPEG` |
| `rateControl.frameRateLimit` | 30, 25, 20, 15, 10, 5, 1 (JPEG는 최대 15) |
| `rateControl.bitrateLimit` | kbps. 메인 512~16384, 서브 64~2048, JPEG 128~4096 |
| `rateControl.constantBitRate` | `true` CBR / `false` VBR |
| `govLength` | 1~120 |
| `profile` | H.264 `Baseline` / `Main` / `High`, H.265 `Main` |

### 5.3 영상 조정·오디오·OSD

| 요청 | 권한(변경) | 설명 |
| --- | --- | --- |
| `GET` / `PUT` / `PATCH /api/v1/imaging/settings` | Operator | 밝기·대비·채도·선명도, 노출, 화이트밸런스, BLC/WDR, Day/Night, 안개 제거, 노이즈 제거 |
| `GET /api/v1/imaging/options` | — | 각 항목의 범위 |
| `GET /api/v1/imaging/status` | — | 포커스 위치, 현재 노출 등 |
| `POST /api/v1/imaging/focus` | Operator | `{"onePush": true}` 원터치 AF, `{"absolute": 0.5}`, `{"continuous": 0.3}`, `{"stop": true}` |
| `GET` / `PUT /api/v1/media/video-sources/{토큰}` | Operator | 회전·미러·플립 |
| `GET` / `PUT /api/v1/media/audio` | Operator | 마이크·스피커 켜기, 감도, 볼륨, 코덱(`PCMU`/`PCMA`) |
| `GET` / `POST` / `PUT` / `DELETE /api/v1/media/osd...` | Operator | 화면 글자(OSD) |
| `GET` / `POST` / `PUT` / `DELETE /api/v1/media/masks...` | Operator | 프라이버시 마스크 |

## 6. PTZ·입출력·이벤트

### 6.1 PTZ (전동 줌·포커스 모델)

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/ptz/status` | 현재 위치·동작 상태 |
| `POST /api/v1/ptz/move` | 이동 (Operator). 아래 중 하나 |
| `GET /api/v1/ptz/presets` | 프리셋 목록 |
| `POST /api/v1/ptz/presets` | 현재 위치를 프리셋으로 저장 `{"name": "입구"}` → `{"token": "..."}` |
| `POST /api/v1/ptz/presets/{토큰}` | 프리셋으로 이동 |
| `DELETE /api/v1/ptz/presets/{토큰}` | 프리셋 삭제 |

`/ptz/move` 본문:

| 본문 | 동작 |
| --- | --- |
| `{"continuous": {"zoom": 0.5}, "timeout": "PT5S"}` | 속도로 이동, `timeout` 뒤 자동 정지 (줌 -1~1) |
| `{"absolute": {"zoom": 0.3}, "speed": 1}` | 절대 위치로 이동 (0~1) |
| `{"relative": {"zoom": 0.1}}` | 현재 위치에서 상대 이동 |
| `{"home": true}` | 홈 위치로 |
| `{"stop": true}` | 정지 |

### 6.2 이벤트

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/events/topics` | 장치가 낼 수 있는 이벤트 토픽 목록 (모션, 디지털 입력, AI 규칙 등) |
| `GET /api/v1/events?topic=` | 이벤트 토픽별 현재 상태 |
| `GET /api/v1/push?ch=events,ai,motion` | 실시간 이벤트 스트림 (Server-Sent Events, `text/event-stream`) |

실시간 연결 수에는 제한이 있습니다. 모두 쓰이고 있으면 `/push`가 `503 PushLimit`를 돌려주므로 `/events`를 주기적으로 조회하십시오. VMS 연동에는 ONVIF 이벤트(PullPoint)나 MQTT도 쓸 수 있습니다.

```bash
curl -k -N --digest -u admin:<비밀번호> 'https://192.168.0.100/api/v1/push?ch=events'
```

### 6.3 디지털 입력·릴레이 출력

| 요청 | 설명 |
| --- | --- |
| `GET` / `PUT /api/v1/deviceio/inputs` | 입력 목록, 평상시 상태(`open`/`closed`) |
| `GET /api/v1/deviceio/relays` | 릴레이 목록 `[{"token": "RelayOutput_0", "mode": "Bistable", "idleState": "open", "delayTime": "PT1S"}]` |
| `PUT /api/v1/deviceio/relays/{토큰}` | 릴레이 설정 (`mode`: `Bistable` / `Monostable`) |
| `PUT /api/v1/deviceio/relays/{토큰}/state` | 릴레이 켜고 끄기 `{"state": "active"}` / `{"state": "inactive"}` |
| `GET` / `PUT /api/v1/actions` | 이벤트가 나면 릴레이를 움직이는 규칙 |

### 6.4 AI·모션

| 요청 | 설명 |
| --- | --- |
| `GET` / `PUT /api/v1/ai/configuration` | AI 객체 감지 켜기, 종류별 신뢰도, 영역·라인 규칙 |
| `GET /api/v1/ai/objects` | 지금 감지된 객체 |
| `GET /api/v1/analytics/motion` | 모션 감지 설정 |
| `PUT /api/v1/analytics/configurations/{토큰}` | 모션 감지 설정 변경 |

## 7. 네트워크·시간

| 요청 | 권한(변경) | 설명 |
| --- | --- | --- |
| `GET` / `PUT` / `PATCH /api/v1/device/network/interface` | Operator | IP 주소, DHCP, IPv6 |
| `.../network/gateway`, `.../network/dns`, `.../network/hostname` | Operator | 게이트웨이, DNS, 호스트명 |
| `GET` / `PUT /api/v1/device/network/protocols` | Administrator | HTTP·HTTPS·RTSP 포트 `[{"name": "RTSP", "enabled": true, "port": [554]}]` |
| `GET` / `PUT /api/v1/device/network/ipfilter` | Administrator | IP 필터 |
| `GET` / `PUT /api/v1/device/network/dot1x` | Administrator | IEEE 802.1X |
| `GET` / `PUT /api/v1/device/network/discovery` | Operator | ONVIF 검색 허용 |
| `GET` / `PUT /api/v1/device/ddns` | Administrator | DDNS |
| `GET` / `PUT /api/v1/mqtt/brokers` | Administrator | MQTT 브로커 (최대 2개) |
| `GET /api/v1/device/time` | — | 장치 시각, 시간대, NTP 상태 |
| `PUT /api/v1/device/time` | Administrator | 시각 직접 설정, 시간대 |
| `GET` / `PUT` / `PATCH /api/v1/device/ntp` | Operator | NTP 서버 |

> ⚠️ IP 주소나 포트를 바꾸면 응답 뒤 연결이 끊깁니다. 새 주소로 다시 접속하십시오.

## 8. 시스템

모두 Administrator 권한입니다(상태 조회 제외).

| 요청 | 설명 |
| --- | --- |
| `GET /api/v1/system/status` | 가동 시간, CPU·메모리·네트워크 사용량, 워치독 상태 (User) |
| `GET /api/v1/system/clients` | 접속 중인 클라이언트 (User) |
| `POST /api/v1/system/reboot` | 재부팅 (약 2초 뒤) |
| `POST /api/v1/system/factory-default` | 공장 초기화 (약 2초 뒤). 본문 `{}`는 전부, `{"categories": [...]}`는 고른 항목만 (`GET`으로 항목 목록 조회) |
| `GET /api/v1/system/firmware` | 펌웨어 버전, 업그레이드 진행 상태 |
| `POST /api/v1/system/firmware` | 펌웨어 업그레이드: 본문에 `.mkfw` 파일 그대로 (최대 64 MB). 서명 검사 뒤 설치하고 재부팅. 진행은 `GET`의 `status`로 확인 |
| `POST /api/v1/system/backup` | 설정 백업 `{"password": "<백업 비밀번호>"}` → 백업 JSON (비밀값은 백업 비밀번호로 암호화) |
| `POST /api/v1/system/restore` | 설정 복원 `{"backup": <백업 JSON>, "password": "<백업 비밀번호>"}` → 복원 뒤 재부팅 |
| `GET /api/v1/system/auditlog?q=&from=&to=&offset=&limit=` | 감사기록 (최신 순, 최대 1000개씩) |
| `GET /api/v1/system/auditlog/download` | 감사기록 CSV |

펌웨어 업그레이드 중에는 API가 `503`을 돌려주고, RTSP 새 연결을 받지 않습니다.

```bash
curl -k --digest -u admin:<비밀번호> --data-binary @MK-5535_v0.2.0.mkfw -H 'Content-Type: application/octet-stream' https://192.168.0.100/api/v1/system/firmware
```

## 9. ONVIF

NVR·VMS 연동에는 이 API 대신 ONVIF를 쓰는 것이 표준입니다. MK 시리즈는 ONVIF Profile S·T·M을 지원합니다.

| 항목 | 값 |
| --- | --- |
| 장치 서비스 | `http://<IP>/onvif/device_service` |
| 인증 | WS-UsernameToken 또는 HTTP Digest (같은 사용자 목록) |
| 검색 | WS-Discovery (UDP 3702) |
