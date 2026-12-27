---
title: MK 시리즈 테스트 가이드
description: MK 시리즈 IP 카메라의 MQTT, IPv6, 802.1X, DDNS 시험 환경 구성과 시험 절차
---

# MK 시리즈 테스트 가이드

{::options toc_levels="2..3" /}

> 이 문서는 **MK 시리즈 IP 카메라**의 **MQTT, IPv6, 802.1X, DDNS** 기능을 시험하는 방법을 설명합니다. 대상은 개발·품질·기술지원 담당자입니다.
>
> 기능마다 필요한 프로그램·장비·사이트, 시험 환경을 만드는 방법, 시험 절차와 기대 결과, 문제가 생겼을 때 확인할 내용을 다룹니다. 적용 펌웨어 v0.9.8-5eae135 기준입니다. 화면 설명은 [사용자 설명서](../)를 참고하십시오.

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. 공통 준비

| 준비물 | 용도 | 받는 곳 |
| --- | --- | --- |
| 시험 대상 카메라 | 관리자(`admin`) 계정으로 로그인 가능한 상태 | — |
| 시험용 PC | Windows 10/11 또는 Ubuntu 22.04 이상. 아래 서버·도구 실행 | — |
| 관리형 스위치 또는 PoE 스위치 | 카메라·PC 연결 (802.1X는 포트 인증 지원 스위치) | — |
| 웹 브라우저 | 카메라 웹 설정 | Chrome·Edge 최신 |
| Wireshark | 패킷 확인 (MQTT, ICMPv6, EAPOL, HTTPS) | <https://www.wireshark.org/> |
| VLC 미디어 플레이어 | RTSP 영상 확인 | <https://www.videolan.org/> |
| ONVIF Device Manager | ONVIF 검색·설정 확인 | <https://sourceforge.net/projects/onvifdm/> |
| [mInstaller](../../mInstaller/) | 카메라 검색, IP 변경 (IPv4) | 사내 배포 |

- 시험 중 바꾼 설정은 시험이 끝나면 원래대로 돌려놓습니다. 802.1X와 IPv6는 설정이 틀리면 카메라에 접속하지 못할 수 있으므로, 시험 전에 **IPv4로 접속할 수 있는 다른 경로**(다른 스위치 포트, mInstaller)를 확인해 둡니다.
- 시험 결과는 시험 번호, 펌웨어 버전, 모델, 결과(합격/불합격), 화면 캡처를 함께 기록합니다.
- 화면의 '상태' 줄은 2~5초마다 자동으로 바뀝니다. 결과를 볼 때 몇 초 기다립니다.

## 2. MQTT

카메라는 이벤트(모션, 디지털 입력, AI 규칙 등)를 JSON으로 MQTT 브로커에 보냅니다(ONVIF Profile M의 이벤트 브로커). 설정 위치는 **설정 › 이벤트 › MQTT**이며 관리자만 볼 수 있습니다.

### 2.1 기능 요약

| 항목 | 내용 |
| --- | --- |
| 프로토콜 | MQTT 3.1.1, clean session, Last Will 없음 |
| 주소 | `mqtt://host[:1883]` 또는 `mqtts://host[:8883]`. 웹소켓(`ws://`)은 지원하지 않음. IPv6는 `mqtt://[2001:db8::1]` |
| 브로커 수 | 최대 2개 |
| 인증 | 사용자·비밀번호 (선택). 클라이언트 인증서는 지원하지 않음 |
| TLS | `mqtts://`에서 CA 인증서를 넣으면 브로커 인증서와 호스트 이름을 검증. 비우면 암호화만 하고 검증하지 않음 |
| QoS | 0 (최대 한 번), 1 (최소 한 번), 2 (정확히 한 번) |
| retain | 상태 이벤트(모션, 디지털 입력, 릴레이, AI 영역 침입 등)는 retain으로 보냄. 나중에 구독해도 지금 상태를 바로 받음. 순간 이벤트(라인 통과, 나타남, 사라짐, 비명 등)와 AI 객체 메시지는 retain 없음 |
| 클라이언트 ID | `mkin_cam-xxxxxxxx` (저장하거나 재부팅할 때마다 바뀜) |
| keep-alive | 60초 |
| 재연결 | 1, 2, 4 … 최대 60초 간격 |
| 대기열 | 브로커마다 500개. 넘치면 가장 오래된 것부터 버리고 '버린 이벤트'가 늘어남. AI 객체 메시지는 대기열이 100개 미만일 때만 넣음 |
| 이벤트 토픽 | `<토픽 접두사>/onvif-ej/<이벤트 토픽>/&<소스 값>` (ONVIF Core 9.12 형식). 이벤트 토픽에서 `tns1:`만 빼고 `mk:`는 그대로 둠. 소스 값이 여럿이면 `/`로 이음 |
| AI 객체 토픽 | `<토픽 접두사>/VideoAnalytics` |

### 2.2 필요한 도구와 사이트

| 도구 | 용도 | 받는 곳 |
| --- | --- | --- |
| Eclipse Mosquitto | 시험용 MQTT 브로커, `mosquitto_sub` 구독 명령 | <https://mosquitto.org/download/> (Ubuntu: `sudo apt install mosquitto mosquitto-clients`) |
| MQTT Explorer | 토픽 트리와 JSON 메시지를 화면으로 확인 | <https://mqtt-explorer.com/> |
| test.mosquitto.org | 설치 없이 쓰는 공개 시험 브로커 | <https://test.mosquitto.org/> |
| OpenSSL | mqtts용 CA·서버 인증서 만들기 | Ubuntu 기본 포함, Windows는 Git for Windows에 포함 |

공개 시험 브로커는 누구나 메시지를 볼 수 있습니다. 고객 정보나 실제 설치 현장의 카메라로는 쓰지 않고, 토픽 접두사를 남과 겹치지 않게 정합니다(예: `mkin-test-5535`).

| test.mosquitto.org 포트 | 카메라 주소 | 비고 |
| --- | --- | --- |
| 1883 | `mqtt://test.mosquitto.org` | 암호화·인증 없음 |
| 1884 | `mqtt://test.mosquitto.org:1884` | 사용자 `rw` / 비밀번호 `readwrite` |
| 8883 | `mqtts://test.mosquitto.org` | CA 인증서 `mosquitto.org.crt`를 사이트에서 받아 'CA 인증서'에 넣음 |
| 8884 | — | 클라이언트 인증서가 필요하므로 시험 불가 |

### 2.3 시험 브로커 구성 (PC)

인증이 있는 브로커를 PC에 만듭니다(Ubuntu 기준).

1. 사용자를 만듭니다.

   ```bash
   sudo mosquitto_passwd -c /etc/mosquitto/passwd camera01
   ```

2. `/etc/mosquitto/conf.d/test.conf`를 만듭니다.

   ```conf
   listener 1883
   allow_anonymous false
   password_file /etc/mosquitto/passwd

   # mqtts (2.4 참고)
   listener 8883
   cafile   /etc/mosquitto/certs/ca.crt
   certfile /etc/mosquitto/certs/server.crt
   keyfile  /etc/mosquitto/certs/server.key
   ```

3. 브로커를 다시 시작하고, 다른 창에서 모든 토픽을 구독합니다.

   ```bash
   sudo systemctl restart mosquitto
   mosquitto_sub -h localhost -u camera01 -P <비밀번호> -t 'cam1/#' -F 'retain=%r %t %p'
   ```

   `retain=1`은 브로커가 보관하던 상태, `retain=0`은 구독한 뒤에 새로 온 메시지입니다. 토픽에 `&`가 들어 있으므로 명령줄에서는 토픽을 작은따옴표로 묶습니다.

Windows에서는 Mosquitto를 설치한 폴더에서 `mosquitto.exe -c test.conf -v`로 실행하고, 방화벽에서 TCP 1883·8883을 허용합니다.

### 2.4 mqtts용 인증서 만들기

```bash
mkdir -p /etc/mosquitto/certs && cd /etc/mosquitto/certs
# 시험용 CA
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -keyout ca.key -out ca.crt -subj "/CN=MKIN Test CA"
# 브로커 인증서: CN과 subjectAltName에 카메라가 쓸 주소(IP 또는 이름)를 넣음
openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj "/CN=192.168.45.10"
printf "subjectAltName=IP:192.168.45.10" > san.ext
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -days 365 -out server.crt -extfile san.ext
sudo chown mosquitto: server.key
```

카메라의 'CA 인증서'에는 `ca.crt` 내용을 붙여 넣거나 '파일에서 읽기'로 넣습니다.

### 2.5 시험 절차

| 번호 | 절차 | 기대 결과 |
| --- | --- | --- |
| MQ-01 | '브로커 추가' → 주소 `mqtt://<PC IP>:1883`, 접두사 `cam1`, 사용자·비밀번호 입력 → 저장 | 상태 `연결됨 · 보낸 이벤트 n`. 브로커 로그에 `mkin_cam-` 클라이언트 접속 |
| MQ-02 | 저장 직후 구독 창 확인 | 상태 이벤트의 현재 값이 하나씩 옴 (모션 `"IsMotion":"false"`, 디지털 입력, 릴레이, DDNS 등) |
| MQ-02a | 구독 명령을 끝냈다가 다시 실행 | 새 이벤트가 없어도 상태 이벤트가 `retain=1`로 바로 옴. 순간 이벤트는 오지 않음 |
| MQ-03 | 카메라 앞에서 움직임 | `cam1/onvif-ej/RuleEngine/CellMotionDetector/Motion/&VideoSourceConfig_0/VideoAnalytics_0/MotionDetectorRule`에 `"IsMotion":"true"`, 멈추면 `"false"` |
| MQ-04 | 디지털 입력 단락 (I/O 모델) | `cam1/onvif-ej/Device/Trigger/DigitalInput/&DigitalInput_0`에 `"LogicalState":"true"` |
| MQ-05 | AI 영역 규칙 `Region1`에 사람이 들어감 (AI 모델) | `cam1/onvif-ej/RuleEngine/FieldDetector/ObjectsInside/&VideoSourceConfig_0/VideoAnalytics_0/Region1`에 `"IsInside":"true"`, `Source.Rule`이 규칙 이름 |
| MQ-06 | AI 라인 규칙 `Line1` 통과 | `cam1/onvif-ej/RuleEngine/LineDetector/Crossed/&VideoSourceConfig_0/VideoAnalytics_0/Line1`에 `ObjectId`, `Direction`(`Entering` 또는 `Exiting`) |
| MQ-06a | MQ-05의 규칙에서 침입의 '모션 감지 연동'을 켜고 저장, 사람이 들어감 | 영역 침입 이벤트와 함께 모션 이벤트도 `"IsMotion":"true"` |
| MQ-06b | **설정 › 이벤트 › 오디오 감지**에서 비명 감지를 켜고 비명 소리를 들려줌 (마이크 모델) | `cam1/onvif-ej/RuleEngine/AudioDetector/Class/&AudioSource_0/ScreamDetector`에 `"Class":"scream"`, `Score`, `Loudness`. 순간 이벤트이므로 끝났다는 메시지는 없음 |
| MQ-07 | 'AI 객체 발행' 켜고 저장 | `cam1/VideoAnalytics`에 `Objects` 배열(객체 상자·종류). 객체가 사라지면 빈 배열 한 번 |
| MQ-07a | MQ-05·MQ-07에서 **설정 › 이벤트 › AI 객체 감지**의 객체 스냅샷을 켜고 저장 | AI 규칙 이벤트의 `Data`와 `VideoAnalytics`의 객체에 `ImageRef`(`http://<IP>/snapshot/object/<번호>.jpg`)가 붙음. 그 주소를 Digest 인증으로 열면 그 객체 JPEG |
| MQ-08 | 이벤트 필터 `tns1:Device/Trigger/DigitalInput` | 디지털 입력만 옴. 모션은 오지 않음 |
| MQ-09 | 이벤트 필터 `tns1:RuleEngine//.` | 모션·AI 규칙 등 RuleEngine 아래 이벤트만 옴 |
| MQ-10 | QoS 1로 저장 | 구독 창에 정상 수신. Wireshark에서 PUBLISH마다 PUBACK |
| MQ-10a | QoS 2로 저장 | 구독 창에 정상 수신. Wireshark에서 PUBLISH → PUBREC → PUBREL → PUBCOMP |
| MQ-11 | 비밀번호를 틀리게 저장 | 상태 `연결 안 됨 — broker refused: bad user name or password` |
| MQ-12 | 브로커 중지(`sudo systemctl stop mosquitto`) 후 이벤트 발생, 1분 뒤 다시 시작 | 중지 중 `연결 안 됨`. 다시 시작하면 최대 60초 안에 `연결됨`, 쌓였던 이벤트가 이어서 오고 상태 이벤트의 현재 값도 다시 옴 |
| MQ-13 | 주소 `mqtts://<PC IP>:8883`, CA 인증서 넣고 저장 | `연결됨`. Wireshark에서 TLS로 암호화됨 |
| MQ-14 | MQ-13에서 다른 CA를 넣음 | `연결 안 됨 — broker certificate: unable to get local issuer certificate` 등 |
| MQ-15 | MQ-13에서 주소를 인증서에 없는 이름·IP로 | `연결 안 됨 — broker certificate: …` (이름은 `hostname mismatch`, IP는 `IP address mismatch` 계열) |
| MQ-16 | CA 인증서를 비우고 mqtts 저장 | `연결됨` (검증 없이 암호화만) |
| MQ-17 | 브로커 2개 등록 (예: PC 브로커와 test.mosquitto.org) | 두 브로커 모두 `연결됨`, 같은 이벤트가 양쪽에 옴. '브로커 추가'로 3개째는 추가되지 않음 |
| MQ-18 | 다음을 하나씩 저장: 주소 `ws://…`, 접두사에 `#`, 접두사를 비움, 같은 주소 두 개 | 모두 저장이 거부되고 오류 표시 |
| MQ-19 | ONVIF Device Manager 또는 VMS의 Event Broker 설정(`AddEventBroker`) | 웹의 MQTT 목록에 같은 브로커가 나타남 |
| MQ-20 | 브로커 삭제 → 저장 | 브로커 접속이 끊어지고 메시지가 더 오지 않음 |

### 2.6 메시지 형식

이벤트 메시지 예 (토픽 `cam1/onvif-ej/RuleEngine/FieldDetector/ObjectsInside/&VideoSourceConfig_0/VideoAnalytics_0/Region1`):

```json
{"UtcTime":"2026-12-22T05:00:00.000Z","Source":{"Rule":"Region1","VideoAnalyticsConfigurationToken":"VideoAnalytics_0","VideoSourceConfigurationToken":"VideoSourceConfig_0"},"Data":{"ImageRef":"http://192.168.0.100/snapshot/object/1796810745120.jpg","IsInside":"true"}}
```

본문은 ONVIF 규격대로 `UtcTime`, `Source`, `Data`만 들어 있습니다. 이벤트 종류는 토픽으로 구분합니다. `Data`가 없는 이벤트(프로파일 변경 등)는 `Data`가 빠집니다.

AI 객체 메시지 예 (토픽 `cam1/VideoAnalytics`, 좌표는 ONVIF 정규화 −1~1, y는 위쪽이 +):

```json
{"UtcTime":"2026-12-22T05:00:00.120Z","Source":"VideoSourceConfig_0","Objects":[{"ObjectId":3,"Class":"Vehicle","Type":"Car","Likelihood":0.87,"BoundingBox":{"left":-0.21,"top":0.35,"right":0.12,"bottom":-0.05},"ImageRef":"http://192.168.0.100/snapshot/object/1796810746301.jpg"}]}
```

`ImageRef`는 객체 스냅샷을 켰을 때만 붙습니다(AI 규칙 이벤트에서는 스냅샷이 없으면 빈 값).

아래 토픽은 모두 `cam1/onvif-ej/` 뒤에 붙습니다. `<규칙>`은 AI 규칙 이름입니다.

| 이벤트 | 토픽 (`cam1/onvif-ej/` 뒤) | Data | retain |
| --- | --- | --- | --- |
| 모션 | `RuleEngine/CellMotionDetector/Motion/&VideoSourceConfig_0/VideoAnalytics_0/MotionDetectorRule` | IsMotion | O |
| 모션 경보 | `VideoSource/MotionAlarm/&VideoSource_0` | State | O |
| 화면 가림·장면 변화 | `VideoSource/GlobalSceneChange/ImagingService/&VideoSource_0` | State | O |
| 디지털 입력 | `Device/Trigger/DigitalInput/&DigitalInput_0` | LogicalState | O |
| 릴레이 | `Device/Trigger/Relay/&RelayOutput_0` | LogicalState | O |
| AI 영역 침입 | `RuleEngine/FieldDetector/ObjectsInside/&VideoSourceConfig_0/VideoAnalytics_0/<규칙>` | IsInside, ImageRef | O |
| AI 배회 | `RuleEngine/LoiteringDetector/ObjectIsLoitering/&VideoSourceConfig_0/VideoAnalytics_0/<규칙>` | IsLoitering, ImageRef | O |
| AI 라인 통과 | `RuleEngine/LineDetector/Crossed/&VideoSourceConfig_0/VideoAnalytics_0/<규칙>` | ObjectId, Direction, ImageRef | — |
| AI 나타남 | `RuleEngine/ObjectAppearing/&VideoSourceConfig_0/VideoAnalytics_0/<규칙>` | ObjectId, ImageRef | — |
| AI 사라짐 | `RuleEngine/ObjectsMissing/&VideoSourceConfig_0/VideoAnalytics_0/<규칙>` | ObjectId, ImageRef | — |
| AI 객체 감지 | `RuleEngine/mk:ObjectDetector/ObjectDetected/&VideoSourceConfig_0` | IsDetected | O |
| 비명 감지 | `RuleEngine/AudioDetector/Class/&AudioSource_0/ScreamDetector` | Class, Score, Loudness | — |
| 녹화 상태 | `Device/mk:Recording/State/&Recording_0` | State | O |
| 저장 장치 이상 | `Device/HardwareFailure/StorageFailure/&SD_0` | Failed | O |
| DDNS 결과 | `Device/mk:Ddns/Status/&<서비스>` (`dyndns2`, `duckdns`, `custom-url`) | Result | O |

- 이벤트 하나를 모든 소스로 구독하려면 끝을 `#`로 씁니다. 예: `cam1/onvif-ej/RuleEngine/FieldDetector/ObjectsInside/#`
- 상태 이벤트는 값이 바뀔 때만 보냅니다.
- 이벤트 필터는 MQTT 토픽이 아니라 `tns1:`가 붙은 원래 토픽으로 씁니다(소스 값은 쓰지 않음). AI 객체 감지는 `tns1:RuleEngine/mk:ObjectDetector/ObjectDetected`입니다. 여러 개는 `|`로 잇습니다.
- 이벤트 필터는 `VideoAnalytics`에는 적용되지 않습니다.

### 2.7 문제 해결

| 상태 줄 오류 | 원인과 조치 |
| --- | --- |
| `resolve <host>: …` | 이름을 찾지 못함. 카메라 DNS 설정 확인 또는 IP 주소로 입력 |
| `<host>:<port>: connect timeout` / `Connection refused` | 브로커가 꺼져 있거나 방화벽. PC 방화벽에서 1883/8883 허용 |
| `broker refused: bad user name or password` / `not authorized` | 계정·비밀번호, 브로커 ACL 확인 |
| `broker certificate: …` | CA 인증서가 브로커 인증서를 발급한 CA인지, 주소가 인증서의 이름·IP와 같은지 확인 |
| `TLS handshake failed` | 포트가 TLS 포트인지(8883), 브로커 TLS 설정 확인 |
| `no reply from broker` / `send failed` | 접속 뒤 브로커가 끊음. 브로커 로그에서 이유 확인 (ACL, 메시지 크기 제한 등) |
| 연결됨인데 구독 창에 이벤트가 없음 | 구독 토픽이 옛 형식(`cam1/RuleEngine/…`)인지 확인. 이벤트는 `cam1/onvif-ej/` 아래로 옴 |
| '버린 이벤트'가 늘어남 | 브로커가 느리거나 끊김. 'AI 객체 발행'은 메시지가 많으므로 필요할 때만 켬 |

## 3. IPv6

카메라는 IPv4와 IPv6를 함께 씁니다. 설정 위치는 **설정 › 네트워크 › IP · DNS**의 `IPv6` 묶음입니다.

### 3.1 기능 요약

| 항목 | 내용 |
| --- | --- |
| 사용 | 기본 켜짐. 켜면 링크 로컬 주소(`fe80::…`)가 항상 생김 |
| 라우터 광고 수락 | 기본 켜짐. 라우터 광고(RA)의 프리픽스로 주소와 기본 경로를 자동 설정 |
| DHCPv6 | `사용 안 함` / `자동`(기본) / `주소와 DNS 받기 (Stateful)` / `DNS만 받기 (Stateless)` |
| 고정 주소 | `주소/프리픽스`, 쉼표로 구분 (예: `2001:db8::10/64`, 프리픽스 생략 시 64). 주소에 쓸 수 없는 글자는 입력되지 않음 |
| 게이트웨이 | 비우면 설정 안 함 (RA를 쓰면 자동) |
| 현재 주소 | `주소/프리픽스 (링크 로컬 \| 고정 \| 라우터 광고 \| DHCPv6)` 형식으로 표시 |

IPv6로 동작하는 서비스와 동작하지 않는 서비스는 다음과 같습니다.

| 서비스 | IPv6 | 비고 |
| --- | --- | --- |
| 웹 (HTTP/HTTPS) | 지원 | `http://[주소]/` |
| ONVIF | 지원 | WS-Discovery가 `ff02::c`로 응답 |
| RTSP | 지원 | 링크 로컬 주소로도 접속됨 |
| MQTT 브로커 접속 | 지원 | `mqtt://[주소]` |
| DDNS | 지원 | 'IPv6'를 켜고 IP 확인 URL이 IPv6를 돌려줄 때 AAAA 갱신 |
| 장치 검색 툴 (mInstaller, devsearch) | 미지원 | IPv4만 |
| mDNS (`<호스트명>.local`) | 미지원 | IPv4만. 호스트명을 바꾸지 않았으면 `MK-5535-D21559.local`처럼 모델명 뒤에 MAC 끝 6자리가 붙음 |
| IP 필터 | 미지원 | IPv4 접속에만 적용. IPv6 접속은 항상 허용 |

### 3.2 필요한 도구와 사이트

| 도구 | 용도 | 받는 곳 |
| --- | --- | --- |
| IPv6 라우터 | RA·DHCPv6 제공 | 공유기의 IPv6 설정 또는 아래 dnsmasq |
| dnsmasq (Linux PC) | 시험망에 RA와 DHCPv6 제공 | `sudo apt install dnsmasq` |
| radvd (Linux PC, 선택) | RA만 제공 | `sudo apt install radvd` |
| `ping` / `ip -6` / `ipconfig` | 주소 확인, 연결 확인 | OS 기본 |
| Wireshark | RA(ICMPv6 134), DHCPv6(UDP 546/547), WS-Discovery 확인 | <https://www.wireshark.org/> |
| VLC | IPv6 RTSP 재생 | <https://www.videolan.org/> |
| ONVIF Device Manager | IPv6 ONVIF 검색 | <https://sourceforge.net/projects/onvifdm/> |
| test-ipv6.com | PC가 인터넷 IPv6를 쓰는지 확인 (DDNS IPv6 시험 전) | <https://test-ipv6.com/> |

시험망에서는 문서용 주소(`2001:db8::/32`)나 ULA(`fd00::/8`)를 씁니다. 이 문서는 `fd00:1::/64`를 예로 듭니다.

### 3.3 시험망 구성 (dnsmasq로 RA·DHCPv6)

카메라와 PC를 인터넷과 분리된 스위치에 연결하고, PC의 유선 인터페이스(예: `enp3s0`)에 주소를 줍니다.

```bash
sudo ip -6 addr add fd00:1::1/64 dev enp3s0
```

`/etc/dnsmasq.d/ipv6-test.conf`:

```conf
interface=enp3s0
port=0                      # DNS 서버 기능은 끔
enable-ra
# Stateful: 주소 fd00:1::100~1ff를 DHCPv6로 나눠 줌
dhcp-range=fd00:1::100,fd00:1::1ff,64,1h
# Stateless 시험 때는 위 줄 대신 아래 줄 (RA로 주소, DHCPv6로 DNS만)
#dhcp-range=fd00:1::,ra-stateless,64,1h
dhcp-option=option6:dns-server,[fd00:1::1]
```

```bash
sudo systemctl restart dnsmasq
```

- RA만 시험할 때는 `dhcp-range=fd00:1::,ra-only,64,1h`를 씁니다.
- 공유기를 쓸 때는 공유기의 IPv6(LAN) 설정에서 SLAAC·DHCPv6 방식을 바꿔 가며 시험합니다.

### 3.4 시험 절차

| 번호 | 절차 | 기대 결과 |
| --- | --- | --- |
| V6-01 | IPv6 `사용` 켜고 저장 (RA 없는 망) | 현재 주소에 `fe80::…/64 (링크 로컬)` |
| V6-02 | PC에서 링크 로컬로 ping. Linux: `ping fe80::1a66:96ff:fed2:1559%enp3s0`, Windows: `ping fe80::…%<인터페이스 번호>` | 응답 |
| V6-03 | RA 켜진 망(dnsmasq `ra-only`) | 현재 주소에 `fd00:1::…/64 (라우터 광고)`, `게이트웨이 fe80::… (라우터 광고)` |
| V6-04 | 브라우저 `http://[fd00:1::<카메라>]/`와 `https://[…]/` | 로그인 화면. 실시간 보기 영상 정상 |
| V6-05 | VLC `rtsp://[fd00:1::<카메라>]/Profile_1` | 영상 재생 (TCP·UDP) |
| V6-05a | V6-01 상태(링크 로컬만)에서, 영역 ID를 받는 RTSP 클라이언트로 `rtsp://[fe80::…%enp3s0]/Profile_1` 재생 (TCP) | 영상 재생. 영역 ID를 받지 못하는 플레이어에서는 접속되지 않음 |
| V6-06 | ONVIF Device Manager에서 검색 (PC가 IPv6만 쓰는 상태로) | 카메라가 검색되고 주소가 `http://[…]/onvif/device_service` |
| V6-07 | DHCPv6 `주소와 DNS 받기 (Stateful)`, dnsmasq Stateful | 현재 주소에 `fd00:1::1xx (DHCPv6)`. dnsmasq 로그에 임대 기록 |
| V6-08 | DHCPv6 `DNS만 받기 (Stateless)`, dnsmasq Stateless | 주소는 `라우터 광고`, DNS 서버에 `fd00:1::1` |
| V6-09 | DHCPv6 `사용 안 함`으로 저장 | DHCPv6 주소가 사라짐 |
| V6-10 | `라우터 광고 수락` 끄고 저장 | 라우터 광고 주소·게이트웨이가 사라짐 |
| V6-11 | 고정 주소 `fd00:1::10/64, fd00:1::11/64`, 게이트웨이 `fd00:1::1` 저장 | 두 주소 모두 `(고정)`으로 표시, 두 주소로 웹 접속 |
| V6-12 | 고정 주소 `fd00:1::10/200` 저장, 이어서 게이트웨이 `abc` 저장 | `IPv6 주소가 올바르지 않습니다: fd00:1::10/200`, `IPv6 게이트웨이 주소가 올바르지 않습니다`. 둘 다 저장 안 됨 |
| V6-13 | DNS 서버에 IPv6 주소(`fd00:1::1`) 입력 후 저장 | 저장됨. MQTT·DDNS를 이름으로 접속할 때 이 DNS 사용 |
| V6-14 | MQTT 브로커 `mqtt://[fd00:1::1]:1883` | `연결됨` (2장) |
| V6-15 | ONVIF Device Manager의 Network 설정에서 IPv6 고정 주소 변경 | 웹의 고정 주소에도 반영 |
| V6-16 | IPv6 `사용` 끄고 저장 | 모든 IPv6 주소가 사라지고 IPv6로 접속 안 됨. IPv4 접속은 정상 |
| V6-17 | IP 필터를 켠 상태에서 IPv6로 접속 | IPv6 접속은 막히지 않음 (알려진 제한) |
| V6-18 | 재부팅 | 설정이 유지되고 같은 주소가 다시 생김 |

### 3.5 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| 브라우저에서 `http://[fe80::…]/`가 열리지 않음 | 브라우저는 링크 로컬 주소(영역 ID `%`)를 지원하지 않습니다. ULA나 전역 주소를 씁니다 |
| 라우터 광고 주소가 생기지 않음 | Wireshark에서 ICMPv6 Router Advertisement(타입 134)가 오는지, `라우터 광고 수락`이 켜져 있는지 확인 |
| DHCPv6 주소가 생기지 않음 | RA의 M 플래그(Managed)가 켜져 있는지, UDP 546/547 패킷이 오가는지 확인 |
| VLC에서 RTSP가 안 됨 | 링크 로컬 주소는 플레이어가 영역 ID(`%`)를 받지 못하면 접속되지 않습니다. 전역·ULA 주소로 확인합니다 |
| mInstaller에서 IPv6 주소가 안 보임 | 장치 검색은 IPv4만 지원합니다. 웹의 현재 주소에서 확인합니다 |

## 4. 802.1X

카메라는 유선 802.1X(EAPOL) 클라이언트로 동작해 스위치 포트에서 인증받습니다. 설정 위치는 **설정 › 네트워크 › 서비스 › 802.1X**이며 관리자만 볼 수 있습니다.

### 4.1 기능 요약

| 항목 | 내용 |
| --- | --- |
| EAP 방식 | `PEAP` (내부 인증 MSCHAPV2·GTC), `TTLS` (MSCHAPV2·PAP), `EAP-TLS`, `EAP-MD5` |
| 입력 | 사용자 이름 (Identity), 익명 ID (PEAP·TTLS), 비밀번호 (TLS 제외), CA 인증서 (MD5 제외), 클라이언트 인증서·개인 키 (TLS) |
| 인증서 형식 | PEM (`.pem`/`.crt`/`.cer`), 클라이언트는 `.p12`/`.pfx`/`.pem` + `.key`, 키 비밀번호 |
| 인증 장치 | 스위치 (Authenticator). 인증 서버는 RADIUS |
| 인증 실패 시 | 계속 재시도. 카메라가 대신 다른 방법으로 접속을 열지 않음 |

| 상태 | 뜻 |
| --- | --- |
| `사용 안 함` | 802.1X 꺼짐 |
| `시작 중` | 인증 프로그램을 시작하는 중 |
| `인증 시도 중` | 스위치와 EAP를 주고받는 중 |
| `인증됨` (초록) | 인증 성공. 성공 직후 DHCP 주소를 다시 받음 |
| `인증 장치 없음 (포트가 802.1X로 제어되지 않음)` | 스위치에서 EAPOL 응답이 없음. 일반 스위치에서는 이 상태로 통신은 정상 |
| `인증 실패` | 계정·비밀번호·인증서가 틀림 |
| `오류` | 인증 프로그램이 종료됨 (5초 뒤 다시 시작) |

### 4.2 필요한 도구와 장비

| 도구·장비 | 용도 | 받는 곳 |
| --- | --- | --- |
| 802.1X 포트 인증 지원 관리형 스위치 | Authenticator | Cisco Catalyst, HPE Aruba, Netgear·TP-Link 관리형(Smart/JetStream) 등 |
| RADIUS 서버 (택1) | 인증 서버 | FreeRADIUS <https://freeradius.org/>, Synology RADIUS Server 패키지, Windows Server NPS |
| hostapd (Linux PC, 스위치가 없을 때) | PC 유선 포트를 Authenticator + 내장 EAP 서버로 | `sudo apt install hostapd` |
| eapol_test (선택) | 카메라 없이 RADIUS 계정 먼저 확인 | wpa_supplicant 소스의 `wpa_supplicant/eapol_test` |
| OpenSSL | CA·서버·클라이언트 인증서 만들기 | OS 기본 |
| Wireshark | EAPOL·RADIUS 패킷 확인 (필터 `eapol`, `radius`) | <https://www.wireshark.org/> |

시험 전에 반드시 다음을 확인합니다.

- 802.1X를 켠 포트에서 인증이 실패하면 카메라에 접속할 수 없습니다. 시험 PC는 **인증을 걸지 않은 포트**에 연결하고, 스위치에서 카메라 포트의 포트 인증을 끄는 방법을 미리 알아 둡니다.
- 카메라 설정을 되돌릴 때는 카메라를 인증 없는 포트로 옮겨 접속한 뒤 `802.1X 사용`을 끕니다.

### 4.3 시험 환경 A: 관리형 스위치 + FreeRADIUS

1. FreeRADIUS를 설치합니다(Ubuntu).

   ```bash
   sudo apt install freeradius
   ```

2. 스위치를 RADIUS 클라이언트로 등록합니다. `/etc/freeradius/3.0/clients.conf`:

   ```conf
   client lab-switch {
       ipaddr = 192.168.45.2       # 스위치 관리 IP
       secret = testing123
   }
   ```

3. 시험 계정을 만듭니다. `/etc/freeradius/3.0/mods-config/files/authorize` 맨 위:

   ```conf
   camera01 Cleartext-Password := "example-pass"
   ```

4. PEAP·TTLS 서버 인증서는 `/etc/freeradius/3.0/certs`에 있습니다. 시험용 인증서를 만들려면 그 폴더에서 `make`를 실행합니다. 카메라 'CA 인증서'에는 `ca.pem` 내용을 넣습니다.
5. `sudo systemctl restart freeradius`. 문제를 볼 때는 `sudo freeradius -X`로 디버그 실행합니다.
6. 스위치에서 RADIUS 서버(PC IP, 1812, secret `testing123`)를 등록하고, 카메라를 연결할 포트를 802.1X 포트 인증(auto)으로 설정합니다. 명령은 스위치 제조사 설명서를 따릅니다.

Synology NAS를 쓸 때는 패키지 센터에서 **RADIUS Server**를 설치하고, 스위치를 클라이언트로 등록한 뒤 NAS 사용자 계정으로 PEAP·TTLS를 시험할 수 있습니다.

### 4.4 시험 환경 B: 스위치 없이 hostapd (PC 직결)

관리형 스위치가 없으면 Linux PC의 유선 포트를 Authenticator로 씁니다. 카메라를 PC 유선 포트에 직접(또는 일반 스위치를 거치지 않고) 연결합니다.

`/etc/hostapd/wired.conf`:

```conf
interface=enp3s0
driver=wired
ieee8021x=1
eap_reauth_period=3600
use_pae_group_addr=1
eap_server=1
eap_user_file=/etc/hostapd/eap_user
ca_cert=/etc/hostapd/ca.pem
server_cert=/etc/hostapd/server.pem
private_key=/etc/hostapd/server.key
```

`/etc/hostapd/eap_user`:

```conf
* PEAP,TTLS,TLS
"camera01" MSCHAPV2,GTC,TTLS-MSCHAPV2,TTLS-PAP "example-pass" [2]
```

EAP-MD5는 터널 없이 바로 인증하므로, MD5를 시험할 때는 `eap_user`를 다음 한 줄로 바꾸고 hostapd를 다시 실행합니다.

```conf
"camera01" MD5 "example-pass"
```

```bash
sudo hostapd -dd /etc/hostapd/wired.conf
```

hostapd는 인증만 하고 포트를 막지는 않으므로, 인증 결과는 카메라의 상태 줄과 hostapd 로그(`CTRL-EVENT-EAP-SUCCESS`)로 확인합니다.

### 4.5 시험 절차

| 번호 | 절차 | 기대 결과 |
| --- | --- | --- |
| DX-01 | 일반 스위치(포트 인증 없음)에서 `802.1X 사용` 켜고 PEAP 계정 저장 | 상태 `인증 장치 없음 (포트가 802.1X로 제어되지 않음)`, 통신 정상 |
| DX-02 | 인증 포트로 옮기고 PEAP / MSCHAPV2, `camera01`, 비밀번호, CA 인증서 | `인증 시도 중` → `인증됨 · EAP-PEAP`. DHCP 주소를 받고 웹 접속 가능 |
| DX-03 | PEAP / GTC | `인증됨` |
| DX-04 | TTLS / MSCHAPV2, TTLS / PAP | `인증됨` |
| DX-05 | 익명 ID `anonymous` 입력 (PEAP) | `인증됨`. Wireshark의 EAP-Response/Identity에 `anonymous` |
| DX-06 | EAP-TLS: 사용자 이름, 클라이언트 인증서(`.p12`)와 키 비밀번호, CA 인증서 | `인증됨 · EAP-TLS`. 저장 뒤 인증서 이름과 만료일이 표시됨 |
| DX-06a | EAP-TLS에서 `.p12`의 키 비밀번호를 틀리게 | `p12/pfx: cannot read (wrong passphrase?)` 오류, 저장 안 됨 |
| DX-06b | EAP-TLS에서 짝이 다른 `.pem` 인증서와 `.key` | `clientKey: does not belong to the client certificate` 오류, 저장 안 됨 |
| DX-07 | EAP-MD5 | `인증됨 · EAP-MD5` (CA 입력 칸 없음) |
| DX-08 | 비밀번호를 틀리게 저장 | `인증 실패 — authentication failed (wrong identity, password or certificate?)`. 인증 포트에서는 카메라 접속 불가 |
| DX-09 | CA 인증서를 다른 CA로 | `인증 실패` |
| DX-10 | CA 인증서를 비우고 PEAP | `인증됨` (서버 인증서 검증 안 함) |
| DX-11 | 인증된 상태에서 RADIUS 서버를 멈추고 스위치 재인증 | `인증 실패` 또는 `인증 시도 중`. 서버를 다시 켜면 `인증됨` |
| DX-12 | 카메라 재부팅 | 부팅 후 자동으로 `인증됨` |
| DX-13 | 인증 포트 케이블을 뽑았다 다시 꽂음 | 다시 `인증됨`, DHCP 주소 다시 받음 |
| DX-14 | `802.1X 사용` 끄고 저장 | `사용 안 함`. 인증 포트에서는 접속 불가, 일반 포트에서 정상 |
| DX-15 | 사용자 이름을 비우고 저장, 처음 설정에서 비밀번호를 비우고 저장 | `identity: required`, `password: required` 오류, 저장 안 됨 |
| DX-16 | CA 인증서 칸에 PEM이 아닌 파일 | `caCert: certificate: not a PEM certificate` 오류 |
| DX-17 | ONVIF Device Manager 또는 VMS에서 802.1X 설정 조회 | 웹과 같은 설정(`dot1x0`)이 보임 |

### 4.6 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| 계속 `인증 장치 없음` | 스위치 포트가 802.1X auto 모드인지, 카메라가 그 포트에 연결됐는지. Wireshark(미러 포트)에서 EAPOL-Start에 응답이 있는지 |
| `인증 실패` | RADIUS 로그(`freeradius -X`)에서 거부 이유 확인: 계정·비밀번호, 내부 인증 방식, 인증서 |
| CA를 넣으면 실패, 비우면 성공 | 넣은 CA가 RADIUS 서버 인증서를 발급한 CA가 아님. 서버 인증서가 만료됐는지 확인 |
| `p12/pfx: … encrypted with an old method` | 키 비밀번호는 맞지만 `.p12`가 오래된 방식(RC2-40 등)으로 암호화됐거나 인증서·키가 빠짐. AES-256으로 다시 내보냄 |
| 인증됨인데 IP가 없음 | 인증 후 VLAN이 바뀌었는지, 그 VLAN에 DHCP 서버가 있는지 |
| `오류` | 인증 프로그램이 비정상 종료. 반복되면 시스템 로그와 함께 개발팀에 전달 |

## 5. DDNS

카메라가 공인 IP 주소를 DDNS 서비스에 주기적으로 알려, 바뀌는 주소에도 같은 호스트 이름으로 접속하게 합니다. 설정 위치는 **설정 › 네트워크 › 서비스 › DDNS**입니다.

### 5.1 기능 요약

| 서비스 (화면 이름) | 필요한 값 | 요청 |
| --- | --- | --- |
| `DynDNS v2 (Dyn, No-IP, ...)` | 서버, 호스트 이름, 사용자, 비밀번호 | `https://<서버>/nic/update?hostname=<호스트>[&myip=<IP>]`. 서버를 비우면 저장되지 않으므로 기본 서버도 `members.dyndns.org`로 적음 |
| `Duck DNS` | 호스트 이름(하위 도메인), 토큰 | `https://www.duckdns.org/update?domains=<하위 도메인>&token=<토큰>&ip=<IP>` |
| `Custom URL` | 갱신 URL (`{host} {ip} {ip6} {user} {password} {token}` 치환) | 입력한 URL. HTTP 2xx면 성공. `{ip}`·`{ip6}`는 공인 IP를 `IP 확인 URL에서 받기`로 정했을 때만 채워짐 |

| 항목 | 내용 |
| --- | --- |
| 갱신 주기 | 1, 5, 10(기본), 15, 30, 60, 180, 360, 720, 1440분. 저장하면 바로 한 번 갱신 |
| 공인 IP | `서비스가 요청 주소로 판단`(기본): IP를 보내지 않고 서비스가 접속 주소로 판단. `IP 확인 URL에서 받기`: URL 응답 본문의 IP를 보냄 |
| IPv6 | 체크하면 IPv6 주소도 갱신 (IP 확인 URL이 IPv6를 돌려줄 때) |
| 보안 | HTTPS는 TLS 1.2 이상, 서버 인증서 검증 |
| 상태 | `마지막 갱신`(성공/실패, 시각, 메시지), `보낸 IP`(`서비스가 요청 주소로 판단`이면 `서비스가 판단`), `마지막 성공` |
| 지금 갱신 | 사용이 켜져 있을 때 바로 갱신하고 결과를 알림 |

카메라 시계가 크게 틀리면 HTTPS 인증서 검증이 실패합니다. 시험 전에 **설정 › 시스템 › 시간**에서 시간이 맞는지 확인합니다.

### 5.2 필요한 계정과 사이트

| 사이트 | 용도 | 비고 |
| --- | --- | --- |
| Duck DNS <https://www.duckdns.org/> | 무료 DDNS. 가장 간단 | 구글·깃허브 계정으로 로그인 → 하위 도메인 추가 → 화면 위의 token 복사 |
| No-IP <https://www.noip.com/> | DynDNS v2 방식 시험 | 무료 계정은 30일마다 확인 필요. 서버 `dynupdate.no-ip.com`, 사용자·비밀번호는 No-IP 계정 |
| Dynu <https://www.dynu.com/> | DynDNS v2 방식 시험 (무료) | 서버 `api.dynu.com`, 사용자·비밀번호는 Dynu 계정 |
| ipify <https://www.ipify.org/> | IP 확인 URL | IPv4: `https://api.ipify.org`, IPv4/IPv6: `https://api64.ipify.org` |
| webhook.site <https://webhook.site/> | Custom URL 시험. 카메라가 보낸 요청을 화면으로 확인 | 접속하면 주어지는 고유 URL을 갱신 URL로 씀. 요청 내용이 공개되므로 실제 비밀번호는 넣지 않음 |
| nslookup / dig | 호스트 이름이 새 IP로 바뀌었는지 확인 | Windows `nslookup`, Linux `dig` |

- 카메라는 인터넷(HTTPS 443)에 나갈 수 있어야 합니다. 게이트웨이와 DNS 설정을 확인합니다.
- 공유기 뒤에 있으면 DDNS에 등록되는 주소는 공유기의 공인 IP입니다. 외부에서 카메라에 접속하려면 공유기 포트 포워딩이 따로 필요하며, 이 시험 범위에는 넣지 않습니다.

### 5.3 시험 절차

| 번호 | 절차 | 기대 결과 |
| --- | --- | --- |
| DD-01 | Duck DNS: `사용`, 서비스 `Duck DNS`, 호스트 이름 `mkin-test`(또는 `mkin-test.duckdns.org`), 토큰 → 저장 | `마지막 갱신` `성공 … · OK`. `보낸 IP`는 `서비스가 판단`. Duck DNS 화면의 current ip가 공인 IP |
| DD-02 | PC에서 `nslookup mkin-test.duckdns.org` | 공인 IP |
| DD-03 | '지금 갱신' | `갱신했습니다` 알림, 마지막 갱신 시각이 바뀜 |
| DD-04 | 토큰을 틀리게 저장 | `실패 · KO` |
| DD-05 | No-IP: 서비스 `DynDNS v2`, 서버 `dynupdate.no-ip.com`, 호스트 이름, 사용자, 비밀번호 → 저장 | `성공 · good <IP>` 또는 `nochg <IP>` |
| DD-06 | DD-05에서 비밀번호를 틀리게 | `실패 · badauth` |
| DD-07 | DD-05에서 등록되지 않은 호스트 이름 | `실패 · nohost` |
| DD-08 | 공인 IP `IP 확인 URL에서 받기`, URL `https://api.ipify.org` | `보낸 IP`에 공인 IPv4 표시 |
| DD-09 | DD-08 상태로 '지금 갱신'을 연속으로 | 두 번째부터 메시지 `unchanged` (IPv4가 같으면 서비스에 보내지 않음) |
| DD-10 | IPv6 망에서 `IPv6` 체크, URL `https://api64.ipify.org` | `보낸 IP`에 IPv6 표시, DDNS 서비스에 AAAA 등록 |
| DD-11 | Custom URL: `https://webhook.site/<고유 ID>?host={host}&ip={ip}&user={user}`, 호스트 이름·사용자 입력, 공인 IP는 DD-08처럼 IP 확인 URL → 저장 | webhook.site 화면에 요청이 오고 `{…}`가 실제 값으로 바뀌어 있음. 상태 `성공 · HTTP 200` |
| DD-12 | DD-11에서 공인 IP를 `서비스가 요청 주소로 판단`, 갱신 주기를 1분으로 바꾸고 10분 기다림 | 1분마다 마지막 갱신 시각이 바뀌고 webhook.site에 요청이 옴. IP 확인 URL을 쓰면 IP가 같은 동안에는 요청을 보내지 않음 |
| DD-13 | `사용` 켜고 필수 값(호스트 이름, 토큰, DynDNS v2의 서버 등)을 비워 저장 | `hostname required`, `token required`, `server required` 등 오류, 저장 안 됨 |
| DD-14 | 카메라 게이트웨이를 틀리게 해 인터넷을 끊고 '지금 갱신' | `갱신 실패: …` 알림, 상태 `실패` |
| DD-15 | MQTT를 켠 상태에서 DDNS 결과가 바뀌게 함 (DD-01 → DD-04) | `cam1/onvif-ej/Device/mk:Ddns/Status/&duckdns`에 `"Result":"ok"`, 이어서 `"Result":"KO"`. 같은 결과가 되풀이되면 다시 오지 않음 |
| DD-16 | ONVIF Device Manager에서 Dynamic DNS 조회 | 웹과 같은 호스트 이름, Type `ClientUpdates` |
| DD-17 | `사용` 끄고 저장 | 더 이상 갱신하지 않음. '지금 갱신' 버튼 비활성. MQTT에는 `"Result":"disabled"` |

### 5.4 문제 해결

| 메시지 | 원인과 조치 |
| --- | --- |
| `badauth` | 사용자·비밀번호 확인. No-IP는 계정 이메일 또는 DDNS 키 사용 |
| `nohost` / `notfqdn` | 호스트 이름이 계정에 등록됐는지, 전체 이름(`xxx.ddns.net`)으로 입력했는지 |
| `KO` (Duck DNS) | 토큰 또는 하위 도메인 확인 |
| `abuse` / `911` | 너무 자주 갱신했거나 서비스 장애. 갱신 주기를 늘리고 잠시 뒤 다시 시도 |
| `HTTPS: server certificate: …` | 카메라 시간이 맞는지, 서버 주소가 맞는지 확인 |
| `HTTP 4xx/5xx` (Custom URL) | URL과 치환 값 확인. webhook.site로 실제 요청을 확인 |
| 성공인데 nslookup 결과가 옛 주소 | DNS 캐시. 몇 분 뒤 다시 확인하거나 `nslookup <호스트> 1.1.1.1`로 확인 |

## 6. 알려진 제한

다음은 결함이 아니라 현재 펌웨어의 동작입니다.

- MQTT: 웹소켓 접속(`ws://`, `wss://`)과 클라이언트 인증서는 지원하지 않습니다. MQTT 설정 화면의 토픽 접두사 설명(`camera1/RuleEngine/…`)에는 `onvif-ej`가 빠져 있으나, 실제 토픽은 2.6의 형식입니다.
- IPv6: 장치 검색 툴과 mDNS는 IPv4만 지원합니다. IP 필터는 IPv6 접속에 적용되지 않습니다. 브라우저와 일부 플레이어는 링크 로컬 주소로 접속하지 못합니다.
- 802.1X: 인증서 올리기는 웹에서만 됩니다(ONVIF는 조회·설정만). EAP-TLS와 실제 스위치 환경은 현장 시험 결과를 함께 기록합니다.
- DDNS: 화면의 서비스는 DynDNS v2, Duck DNS, Custom URL 세 가지입니다. `서비스가 요청 주소로 판단`에서는 매 주기마다 요청을 보냅니다. 화면에는 '비우면 기본 서버'라고 나오지만 DynDNS v2의 서버를 비우면 `server required`로 저장되지 않습니다.

## 7. 결과 기록 양식

| 시험 번호 | 모델 | 펌웨어 | 환경 (브로커·RADIUS·서비스) | 결과 | 비고 (캡처 파일) |
| --- | --- | --- | --- | --- | --- |
| MQ-01 | MK-5535 | v0.9.8 | Mosquitto 2.0, PC 192.168.45.10 | 합격 | mq01.png |
| | | | | | |

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.07 | 최초 작성 |
| v1.01 | 2026.12.08 | 용어를 '비밀번호'로 통일 |
| v1.02 | 2026.12.12 | MQTT 객체 스냅샷 주소(`ImageRef`) 시험(MQ-07a)과 메시지 예 추가 |
| v1.03 | 2026.12.18 | 개정 이력을 문서 끝으로 옮김 |
| v1.04 | 2026.12.18 | 대상 표기를 'MK 시리즈 IP 카메라'로 통합, 모델명은 모델 구분이 필요한 곳(모델별 사양·기본값·예시)에만 남김 |
| v1.05 | 2026.12.22 | 펌웨어 v0.9.8 기준으로 전체 대조. MQTT: `onvif-ej` 토픽·본문 형식, retain, QoS 2, 비명 감지·모션 감지 연동 시험 추가, 토픽 표 교체. IPv6: 링크 로컬 RTSP 시험 추가, 입력 오류 시험 수정. 802.1X: 상태 표시 이름, 인증서 오류 시험 추가. DDNS: 필수 값, IP 확인 URL과 `{ip}`, 결과 이벤트 시험 수정 |
| v1.06 | 2026.12.24 | 펌웨어 v0.9.8-0ad9e11 반영: 802.1X `.p12` 오류 문구와 오래된 암호화 방식 안내(4.5, 4.6) |
| v1.07 | 2026.12.27 | 적용 펌웨어 v0.9.8-5eae135로 대조 (MQTT·IPv6·802.1X·DDNS 시험 내용은 바뀐 것 없음) |
