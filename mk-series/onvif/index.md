---
title: MK 시리즈 ONVIF 연동 매뉴얼
description: NVR·VMS에서 MK 시리즈 카메라를 ONVIF(Profile S·T·M)로 연동하는 방법. 서비스 주소, 인증, 영상·PTZ·이벤트·분석 요청과 응답 예시, 값 범위
---

# MK 시리즈 ONVIF 연동 매뉴얼

{::options toc_levels="2..3" /}

> 이 문서는 NVR·VMS 개발자가 **MK 시리즈 IP 카메라**를 **ONVIF**로 연동하는 방법을 설명합니다. 영상 받기, 설정 바꾸기, PTZ(전동 줌), 이벤트, AI 분석 규칙을 다룹니다.
>
> 각 요청은 SOAP 본문(`<s:Body>` 안)만 보여 줍니다. 봉투(Envelope)와 인증 헤더는 1.4절과 같습니다.
>
> 예시는 MK-5535 펌웨어 v0.3.0에서 실제로 받은 응답입니다(객체 크기·`ImageRef`·회전 90°는 v0.5.0, realm·마스크 수는 v0.7.0, 장치 정보·scope는 v0.9.8-aa9c657 기준). 카메라 주소는 `192.168.0.100`, 포트는 기본값으로 바꿔 적었고, 읽기 좋게 줄을 나눴습니다.
>
> 웹 화면이나 스크립트에서 쓰는 JSON API는 [HTTP API](../api/) 문서를 보십시오. ONVIF와 HTTP API는 같은 설정을 다루므로, 어느 쪽에서 바꿔도 결과가 같습니다.

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. 기본 정보

### 1.1 지원 프로파일과 서비스

MK 시리즈는 ONVIF **Profile S·T·M**을 지원합니다. 최신 ONVIF 시험 도구(Device Test Tool 26.06) 기준으로 적합성을 확보할 예정입니다.

| 서비스 | 주소 | 버전 | S | T | M |
| --- | --- | --- | --- | --- | --- |
| Device | `http://<IP>/onvif/device_service` | 23.12 | ● | ● | ● |
| Media (ver10) | `http://<IP>/onvif/media_service` | 22.12 | ● | | |
| Media2 (ver20) | `http://<IP>/onvif/media2_service` | 23.06 | | ● | ● |
| Imaging | `http://<IP>/onvif/image_service` | 22.06 | ○ | ● | |
| PTZ | `http://<IP>/onvif/ptz_service` | 23.06 | ○ | ○ | |
| Event | `http://<IP>/onvif/event_service` | 22.06 | ● | ● | ● |
| DeviceIO | `http://<IP>/onvif/deviceio_service` | 22.06 | ○ | ● | |
| Analytics | `http://<IP>/onvif/analytics_service` | 23.12 | | ○ | ● |

● 필수 · ○ 조건부. 장치가 지원하는 ONVIF 규격 버전(`GetCapabilities`의 `SupportedVersions`)은 2.0부터 24.12까지입니다.

다음은 지원하지 않습니다.

| 항목 | 대신 쓰는 방법 |
| --- | --- |
| Profile G (Recording·Search·Replay) | SD 녹화 검색·재생은 [HTTP API 3장](../api/#3-sd-녹화-재생) |
| Profile A·C (출입 통제) | 해당 없음 |
| `UpgradeSystemFirmware` (MTOM 첨부 방식) | `StartFirmwareUpgrade` (2.7절) |
| `GetSystemBackup` / `RestoreSystem` | [HTTP API 8.4절](../api/#84-설정-백업복원) |
| SRTP | RTSPS(`rtsps://<IP>:322/...`) |

### 1.2 포트

| 포트 | 용도 |
| --- | --- |
| HTTP 80 | ONVIF SOAP, RTSP over HTTP, 스냅샷 |
| HTTPS 443 | ONVIF SOAP over TLS (`https://<IP>/onvif/...`) |
| RTSP 554 | 실시간 영상 |
| RTSPS 322 | RTSP over TLS |
| UDP 3702 | WS-Discovery (장치 검색) |

HTTP·HTTPS·RTSP 포트는 바꿀 수 있습니다(2.4절 `SetNetworkProtocols`). 서비스 주소(XAddr)는 `GetServices`나 `GetCapabilities` 응답에 있는 값을 쓰십시오. 포트를 바꾸면 주소도 함께 바뀝니다.

### 1.3 장치 검색 (WS-Discovery)

카메라는 UDP 3702의 WS-Discovery `Probe`에 응답하고, 켜질 때 `Hello`, 꺼지거나 주소가 바뀔 때 `Bye`를 보냅니다. IPv4(`239.255.255.250`)와 IPv6(`[FF02::C]`) 모두 동작합니다.

`ProbeMatch`의 Scopes 예:

| Scope | 뜻 |
| --- | --- |
| `onvif://www.onvif.org/Profile/Streaming` | Profile S |
| `onvif://www.onvif.org/Profile/T` | Profile T |
| `onvif://www.onvif.org/Profile/M` | Profile M |
| `onvif://www.onvif.org/hardware/MK-E-CAM_V100%20MK-E5535` | 모델 (제품 모델명, 공백은 `%20`) |
| `onvif://www.onvif.org/name/MK-E5535` | 장치 이름 (바꿀 수 있음, 기본값은 하드웨어 모델명) |
| `onvif://www.onvif.org/type/video_encoder` 등 | 장치 종류 |
| `onvif://www.onvif.org/location/country/korea` | 설치 위치 (바꿀 수 있음) |

`SetDiscoveryMode`를 `NonDiscoverable`로 하면 Probe에 응답하지 않고 Hello·Bye도 보내지 않습니다.

### 1.4 요청 형식과 인증

모든 요청은 SOAP 1.2입니다. `POST`로 서비스 주소에 보내고 `Content-Type: application/soap+xml; charset=utf-8`을 씁니다.

인증은 두 가지 중 하나를 씁니다. 사용자 목록은 웹·RTSP와 같습니다.

| 방식 | 내용 |
| --- | --- |
| **WS-UsernameToken** (권장) | SOAP 헤더의 `wsse:UsernameToken`, `PasswordDigest`(SHA-1) |
| **HTTP Digest** | RFC 7616, `MD5`와 `SHA-256`, `qop=auth`, realm `mkin`(펌웨어 v0.6.0 이전은 `happytimesoft`). 처음 요청에 `401`과 `WWW-Authenticate`가 옴. 응답의 `Server` 헤더도 `mkin`으로 시작 |

WS-UsernameToken 요청 예 (`GetUsers`):

```xml
<?xml version="1.0" encoding="UTF-8"?>
<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"
            xmlns:tds="http://www.onvif.org/ver10/device/wsdl"
            xmlns:tt="http://www.onvif.org/ver10/schema">
  <s:Header>
    <wsse:Security s:mustUnderstand="1"
        xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"
        xmlns:wsu="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">
      <wsse:UsernameToken>
        <wsse:Username>admin</wsse:Username>
        <wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">3xMuYw0RZ0gVp9v0n4l0K3eEoRc=</wsse:Password>
        <wsse:Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">q3P1oF0Yx8k2t9q2l8m1Xw==</wsse:Nonce>
        <wsu:Created>2026-12-11T05:15:30Z</wsu:Created>
      </wsse:UsernameToken>
    </wsse:Security>
  </s:Header>
  <s:Body>
    <tds:GetUsers/>
  </s:Body>
</s:Envelope>
```

`Password` = Base64( SHA-1( Nonce 원래 바이트 + Created + 비밀번호 ) )

| 규칙 | 내용 |
| --- | --- |
| Nonce | 요청마다 새로 만드십시오. 한 번 쓴 Nonce를 다시 보내면 거부합니다(재전송 공격 방지) |
| Created | UTC. 웹의 ONVIF 설정에서 "시각 오차 허용"을 켜면 카메라 시계와 그 이상 차이 나는 요청을 거부합니다. 연동 전에 `GetSystemDateAndTime`으로 시계 차이를 구해 `Created`에 반영하십시오 |
| 인증 없이 되는 요청 | `GetSystemDateAndTime`, `GetServices`, `GetCapabilities`, `GetServiceCapabilities`, `GetWsdlUrl`, `GetHostname`, `GetEndpointReference` 등 ONVIF 규격이 정한 요청 |
| 인증 방식 제한 | 웹의 **설정 → 네트워크 → 서비스 → ONVIF**에서 WS-UsernameToken, HTTP Digest를 각각 끌 수 있습니다 |
| 로그인 잠금 | 웹의 로그인 실패 제한(기본 꺼짐)은 웹 API에만 적용되며 ONVIF·RTSP 요청은 잠그지 않습니다([HTTP API 4.4절](../api/#44-로그인-보안)) |

Python 예 (표준 라이브러리만 사용):

```python
import base64, datetime, hashlib, os, urllib.request

CAM, USER, PW = "192.168.0.100", "admin", "비밀번호"

def onvif(path, body):
    nonce = os.urandom(16)
    created = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    digest = base64.b64encode(hashlib.sha1(nonce + created.encode() + PW.encode()).digest()).decode()
    env = f"""<?xml version="1.0" encoding="UTF-8"?>
<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope"
 xmlns:tds="http://www.onvif.org/ver10/device/wsdl" xmlns:tr2="http://www.onvif.org/ver20/media/wsdl"
 xmlns:tt="http://www.onvif.org/ver10/schema">
<s:Header><wsse:Security s:mustUnderstand="1"
 xmlns:wsse="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd"
 xmlns:wsu="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">
<wsse:UsernameToken><wsse:Username>{USER}</wsse:Username>
<wsse:Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">{digest}</wsse:Password>
<wsse:Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">{base64.b64encode(nonce).decode()}</wsse:Nonce>
<wsu:Created>{created}</wsu:Created></wsse:UsernameToken></wsse:Security></s:Header>
<s:Body>{body}</s:Body></s:Envelope>"""
    req = urllib.request.Request(f"http://{CAM}{path}", env.encode(),
                                 {"Content-Type": "application/soap+xml; charset=utf-8"})
    try:
        return urllib.request.urlopen(req, timeout=10).read().decode()
    except urllib.error.HTTPError as e:   # SOAP Fault도 응답 본문을 읽음
        return e.read().decode()

print(onvif("/onvif/device_service", "<tds:GetDeviceInformation/>"))
print(onvif("/onvif/media2_service",
            "<tr2:GetStreamUri><tr2:Protocol>RtspUnicast</tr2:Protocol>"
            "<tr2:ProfileToken>Profile_1</tr2:ProfileToken></tr2:GetStreamUri>"))
```

### 1.5 권한

사용자 권한은 ONVIF UserLevel입니다.

| UserLevel | 영상·상태 조회 | 설정 조회 | 설정 변경, PTZ, 릴레이 | 사용자·네트워크·시스템 |
| --- | --- | --- | --- | --- |
| User | ✅ | ✅ (비밀값 제외) | ❌ | ❌ |
| Operator | ✅ | ✅ | ✅ | ❌ |
| Administrator | ✅ | ✅ | ✅ | ✅ |

권한이 모자라면 `ter:NotAuthorized` Fault가 옵니다.

### 1.6 오류 (SOAP Fault)

오류는 HTTP `400`(인증 실패는 `401`)과 SOAP Fault로 옵니다. 원인은 Subcode로 구분하십시오.

```xml
<s:Fault>
  <s:Code>
    <s:Value>s:Sender</s:Value>
    <s:Subcode>
      <s:Value>ter:InvalidArgVal</s:Value>
      <s:Subcode><s:Value>ter:NoProfile</s:Value></s:Subcode>
    </s:Subcode>
  </s:Code>
  <s:Reason><s:Text xml:lang="en">Profile Not Exist</s:Text></s:Reason>
</s:Fault>
```

자주 보는 Subcode:

| Subcode | 원인 |
| --- | --- |
| `ter:NotAuthorized` | 인증 실패, 권한 부족. 인증 실패는 카메라 감사기록에 `ONVIF sign-in failed`로 남음(같은 IP·사용자의 반복은 10분 단위로 묶음). 사용자 이름이 없는 요청(HTTP Digest의 첫 요청)은 남기지 않음(v0.9.7부터) |
| `ter:InvalidArgVal` / `ter:NoProfile` | 없는 프로파일 토큰 |
| `ter:InvalidArgVal` / `ter:NoConfig` | 없는 설정 토큰 |
| `ter:InvalidArgVal` / `ter:ConfigModify` | 지원하지 않는 값 (예: 그 스트림에 없는 해상도) |
| `ter:InvalidArgVal` / `ter:SettingsInvalid` | Imaging 값이 범위 밖 |
| `ter:InvalidArgVal` / `ter:InvalidStreamSetup` | 지원하지 않는 스트림 방식 (예: 멀티캐스트가 꺼져 있음) |
| `ter:OperationProhibited` / `ter:Password` | 비밀번호 규칙 위반 |
| `ter:OperationProhibited` / `ter:UsernameTooShort` | 아이디가 너무 짧음 |
| `ter:ActionNotSupported` | 지원하지 않는 요청 |

### 1.7 연동 순서

NVR·VMS에서 카메라를 등록할 때 보통 다음 순서로 부릅니다.

1. `GetSystemDateAndTime` (인증 없음): 시계 차이 구하기
2. `GetServices` 또는 `GetCapabilities`: 서비스 주소 얻기
3. `GetDeviceInformation`: 제조사·모델·펌웨어·시리얼
4. Media2 `GetProfiles`: 프로파일 목록과 인코더 설정
5. Media2 `GetStreamUri`: RTSP 주소 얻기, RTSP로 영상 받기
6. Event `CreatePullPointSubscription` → `PullMessages` 반복: 이벤트 받기

## 2. Device 서비스

주소: `http://<IP>/onvif/device_service`, 접두어 `tds` = `http://www.onvif.org/ver10/device/wsdl`

### 2.1 장치 정보

**GetDeviceInformation**

```xml
<tds:GetDeviceInformation/>
```

응답:

```xml
<tds:GetDeviceInformationResponse>
  <tds:Manufacturer>MARKIN</tds:Manufacturer>
  <tds:Model>MK-E5535</tds:Model>
  <tds:FirmwareVersion>0.9.8-aa9c657</tds:FirmwareVersion>
  <tds:SerialNumber>0ceee012-8308-4093-8dce-1b34375f50b9</tds:SerialNumber>
  <tds:HardwareId>MK-E5535</tds:HardwareId>
</tds:GetDeviceInformationResponse>
```

| 필드 | 내용 |
| --- | --- |
| `SerialNumber` | 장치 고유 UUID. 공장 초기화해도 바뀌지 않음. NVR에서 장치를 구분할 때 쓰십시오 |
| `Model` | 하드웨어 모델명 `MK-E<모델 번호>` (v0.9.8-aa9c657부터). v0.9.0부터 v0.9.8-5cebf69까지는 제품 모델명(`MK-E-CAM_V100 MK-E5535`), 그 이전은 `MK-5535` |
| `FirmwareVersion` | `<major>.<minor>.<patch>-<커밋 7자리>` (v0.9.0부터 앞에 `v` 없음) |
| `HardwareId` | 하드웨어 모델명 `MK-E<모델 번호>` (v0.9.0부터. 이전은 보드 이름 `MI-5A33`) |

**GetServices** (`IncludeCapability`를 `true`로 하면 서비스별 능력치도 옴)

```xml
<tds:GetServices><tds:IncludeCapability>false</tds:IncludeCapability></tds:GetServices>
```

```xml
<tds:GetServicesResponse>
  <tds:Service>
    <tds:Namespace>http://www.onvif.org/ver10/device/wsdl</tds:Namespace>
    <tds:XAddr>http://192.168.0.100/onvif/device_service</tds:XAddr>
    <tds:Version><tt:Major>23</tt:Major><tt:Minor>12</tt:Minor></tds:Version>
  </tds:Service>
  <tds:Service>
    <tds:Namespace>http://www.onvif.org/ver20/media/wsdl</tds:Namespace>
    <tds:XAddr>http://192.168.0.100/onvif/media2_service</tds:XAddr>
    <tds:Version><tt:Major>23</tt:Major><tt:Minor>6</tt:Minor></tds:Version>
  </tds:Service>
  <!-- event, media, ptz, imaging, analytics, deviceIO 서비스가 이어짐 (1.1절 표) -->
</tds:GetServicesResponse>
```

**GetServiceCapabilities** 응답 (주요 값):

```xml
<tds:Capabilities>
  <tds:Network IPFilter="true" ZeroConfiguration="true" IPVersion6="true" DynDNS="true"
               Dot11Configuration="false" Dot1XConfigurations="1" HostnameFromDHCP="true"
               NTP="2" DHCPv6="true"/>
  <tds:Security UsernameToken="true" HttpDigest="true" Dot1X="true" MaxUsers="10"
                MaxUserNameLength="32" MaxPasswordLength="16" HashingAlgorithms="MD5,SHA-256" .../>
  <tds:System DiscoveryResolve="true" DiscoveryBye="true" FirmwareUpgrade="true"
              HttpFirmwareUpgrade="true" .../>
</tds:Capabilities>
```

### 2.2 날짜·시간

**GetSystemDateAndTime** (인증 없음)

```xml
<tds:GetSystemDateAndTimeResponse>
  <tds:SystemDateAndTime>
    <tt:DateTimeType>NTP</tt:DateTimeType>
    <tt:DaylightSavings>false</tt:DaylightSavings>
    <tt:TimeZone><tt:TZ>KST-9</tt:TZ></tt:TimeZone>
    <tt:UTCDateTime>
      <tt:Time><tt:Hour>5</tt:Hour><tt:Minute>15</tt:Minute><tt:Second>30</tt:Second></tt:Time>
      <tt:Date><tt:Year>2026</tt:Year><tt:Month>12</tt:Month><tt:Day>11</tt:Day></tt:Date>
    </tt:UTCDateTime>
  </tds:SystemDateAndTime>
</tds:GetSystemDateAndTimeResponse>
```

**SetSystemDateAndTime** (Administrator): NTP 사용, 한국 시간

```xml
<tds:SetSystemDateAndTime>
  <tds:DateTimeType>NTP</tds:DateTimeType>
  <tds:DaylightSavings>false</tds:DaylightSavings>
  <tds:TimeZone><tt:TZ>KST-9</tt:TZ></tds:TimeZone>
</tds:SetSystemDateAndTime>
```

수동으로 맞출 때는 `DateTimeType`을 `Manual`로 하고 `UTCDateTime`을 함께 보냅니다.

| 필드 | 값 범위 |
| --- | --- |
| `DateTimeType` | `NTP` / `Manual` |
| `TZ` | POSIX TZ 문자열 (`KST-9`, `CET-1CEST,M3.5.0,M10.5.0/3` 등) |
| `DaylightSavings` | `true` / `false` |

**GetNTP** / **SetNTP**: NTP 서버는 최대 2개, 이름(`DNS`)·IPv4·IPv6 주소, DHCP로 받기(`FromDHCP`)를 지원합니다.

```xml
<tds:SetNTP>
  <tds:FromDHCP>false</tds:FromDHCP>
  <tds:NTPManual><tt:Type>DNS</tt:Type><tt:DNSname>pool.ntp.org</tt:DNSname></tds:NTPManual>
</tds:SetNTP>
```

### 2.3 사용자

| 요청 | 권한 |
| --- | --- |
| `GetUsers` | Administrator |
| `CreateUsers` / `SetUser` / `DeleteUsers` | Administrator |

**CreateUsers**

```xml
<tds:CreateUsers>
  <tds:User>
    <tt:Username>viewer01</tt:Username>
    <tt:Password>Cam#Vw8274z</tt:Password>
    <tt:UserLevel>User</tt:UserLevel>
  </tds:User>
</tds:CreateUsers>
```

```xml
<tds:CreateUsersResponse/>
```

**GetUsers** 응답 (비밀번호는 오지 않음):

```xml
<tds:GetUsersResponse>
  <tds:User><tt:Username>admin</tt:Username><tt:UserLevel>Administrator</tt:UserLevel></tds:User>
  <tds:User><tt:Username>viewer01</tt:Username><tt:UserLevel>User</tt:UserLevel></tds:User>
</tds:GetUsersResponse>
```

**SetUser**: 같은 형식으로 비밀번호나 UserLevel을 바꿉니다. **DeleteUsers**: `<tds:Username>viewer01</tds:Username>`

| 필드 | 값 범위 |
| --- | --- |
| `Username` | 5~32자. 영문·숫자와 `.` `_` `-` `@` |
| `Password` | 9~16자. 숫자·대문자·소문자·특수문자 각 1개 이상. 같은 문자 3번 연속(`aaa`), 키보드 순서 4자(`1234`, `qwer`, 거꾸로 포함), 아이디와 같은 값, 직전 비밀번호는 쓸 수 없음 |
| `UserLevel` | `Administrator` / `Operator` / `User` (`Anonymous`는 만들 수 없음) |
| 사용자 수 | 최대 10명 |

규칙을 어기면 Fault가 옵니다.

```xml
<s:Fault>
  <s:Code><s:Value>s:Sender</s:Value>
    <s:Subcode><s:Value>ter:OperationProhibited</s:Value>
      <s:Subcode><s:Value>ter:Password</s:Value></s:Subcode></s:Subcode></s:Code>
  <s:Reason><s:Text xml:lang="en">Too weak password</s:Text></s:Reason>
</s:Fault>
```

처음 설치한 카메라는 웹에 처음 로그인할 때 관리자 비밀번호를 바꾸게 되어 있습니다. 바꾼 비밀번호로 ONVIF에 연결하십시오.

### 2.4 네트워크

| 요청 | 내용 |
| --- | --- |
| `GetNetworkInterfaces` / `SetNetworkInterfaces` | IPv4 고정·DHCP, IPv6 (고정, DHCPv6, RA) |
| `GetNetworkDefaultGateway` / `SetNetworkDefaultGateway` | 기본 게이트웨이 |
| `GetDNS` / `SetDNS` | DNS 서버, DHCP로 받기 |
| `GetHostname` / `SetHostname` / `SetHostnameFromDHCP` | 호스트 이름 |
| `GetNetworkProtocols` / `SetNetworkProtocols` | HTTP·HTTPS·RTSP 켜기와 포트 |
| `GetZeroConfiguration` / `SetZeroConfiguration` | 링크 로컬 주소(169.254.x.x) |
| `GetDiscoveryMode` / `SetDiscoveryMode` | `Discoverable` / `NonDiscoverable` |
| `GetScopes` / `SetScopes` / `AddScopes` / `RemoveScopes` | 검색 Scope (`name`, `location`) |
| `GetIPAddressFilter` / `SetIPAddressFilter` / `Add…` / `Remove…` | IP 필터 |
| `GetDynamicDNS` / `SetDynamicDNS` | DDNS |
| `GetDot1XConfigurations` / `CreateDot1XConfiguration` / `SetDot1XConfiguration` / `DeleteDot1XConfiguration` | IEEE 802.1X (1개) |

설정 변경은 모두 Administrator 권한입니다.

**GetNetworkInterfaces** 응답:

```xml
<tds:GetNetworkInterfacesResponse>
  <tds:NetworkInterfaces token="NetworkInterfaceToken_1">
    <tt:Enabled>true</tt:Enabled>
    <tt:Info><tt:Name>eth0</tt:Name><tt:HwAddress>30-C5-99-B1-E3-F7</tt:HwAddress><tt:MTU>1500</tt:MTU></tt:Info>
    <tt:IPv4>
      <tt:Enabled>true</tt:Enabled>
      <tt:Config>
        <tt:Manual><tt:Address>192.168.0.100</tt:Address><tt:PrefixLength>24</tt:PrefixLength></tt:Manual>
        <tt:DHCP>false</tt:DHCP>
      </tt:Config>
    </tt:IPv4>
    <tt:IPv6>
      <tt:Enabled>true</tt:Enabled>
      <tt:Config><tt:AcceptRouterAdvert>true</tt:AcceptRouterAdvert><tt:DHCP>Auto</tt:DHCP></tt:Config>
    </tt:IPv6>
  </tds:NetworkInterfaces>
</tds:GetNetworkInterfacesResponse>
```

**SetNetworkInterfaces** (고정 IP로 바꾸기):

```xml
<tds:SetNetworkInterfaces>
  <tds:InterfaceToken>NetworkInterfaceToken_1</tds:InterfaceToken>
  <tds:NetworkInterface>
    <tt:Enabled>true</tt:Enabled>
    <tt:IPv4>
      <tt:Enabled>true</tt:Enabled>
      <tt:Manual><tt:Address>192.168.0.120</tt:Address><tt:PrefixLength>24</tt:PrefixLength></tt:Manual>
      <tt:DHCP>false</tt:DHCP>
    </tt:IPv4>
  </tds:NetworkInterface>
</tds:SetNetworkInterfaces>
```

```xml
<tds:SetNetworkInterfacesResponse><tds:RebootNeeded>false</tds:RebootNeeded></tds:SetNetworkInterfacesResponse>
```

응답을 보낸 뒤 약 1초 후에 새 주소로 바뀌고, 새 주소로 WS-Discovery `Hello`를 보냅니다. 재부팅은 필요 없습니다.

**GetNetworkProtocols** 응답:

```xml
<tds:GetNetworkProtocolsResponse>
  <tds:NetworkProtocols><tt:Name>HTTP</tt:Name><tt:Enabled>true</tt:Enabled><tt:Port>80</tt:Port></tds:NetworkProtocols>
  <tds:NetworkProtocols><tt:Name>HTTPS</tt:Name><tt:Enabled>true</tt:Enabled><tt:Port>443</tt:Port></tds:NetworkProtocols>
  <tds:NetworkProtocols><tt:Name>RTSP</tt:Name><tt:Enabled>true</tt:Enabled><tt:Port>554</tt:Port></tds:NetworkProtocols>
</tds:GetNetworkProtocolsResponse>
```

| 항목 | 값 범위 |
| --- | --- |
| `Name` | `HTTP` / `HTTPS` / `RTSP` |
| `Port` | 1~65535 |

> ⚠️ HTTP를 끄거나 포트를 바꾸면 ONVIF 주소도 바뀝니다. 바꾼 뒤에는 `GetServices`로 주소를 다시 받으십시오.

**GetIPAddressFilter** 응답 (목록이 비어 있으면 필터 꺼짐):

```xml
<tds:GetIPAddressFilterResponse>
  <tds:IPAddressFilter><tt:Type>Deny</tt:Type></tds:IPAddressFilter>
</tds:GetIPAddressFilterResponse>
```

`Type`은 `Allow`(목록만 허용) / `Deny`(목록 차단), 주소는 `IPv4Address`에 `Address`와 `PrefixLength`로 넣습니다.

**GetDynamicDNS** 응답: `Type`은 `NoUpdate` / `ClientUpdates`. 서비스 종류와 계정은 웹이나 HTTP API에서 정합니다.

### 2.5 릴레이 출력

Device 서비스의 `GetRelayOutputs`, `SetRelayOutputSettings`, `SetRelayOutputState`는 DeviceIO 서비스(7장)와 같은 릴레이를 다룹니다.

```xml
<tds:GetRelayOutputsResponse>
  <tds:RelayOutputs token="RelayOutput_0">
    <tt:Properties><tt:Mode>Bistable</tt:Mode><tt:DelayTime>PT1S</tt:DelayTime><tt:IdleState>open</tt:IdleState></tt:Properties>
  </tds:RelayOutputs>
</tds:GetRelayOutputsResponse>
```

### 2.6 재부팅·공장 초기화

| 요청 | 권한 | 내용 |
| --- | --- | --- |
| `SystemReboot` | Administrator | 응답을 보낸 뒤 WS-Discovery `Bye`를 보내고 재부팅 |
| `SetSystemFactoryDefault` | Administrator | 모든 설정을 공장 기본값으로 되돌리고 재부팅. `Soft`와 `Hard` 모두 네트워크·사용자까지 초기화 |

```xml
<tds:SetSystemFactoryDefault><tds:FactoryDefault>Hard</tds:FactoryDefault></tds:SetSystemFactoryDefault>
```

> ⚠️ 공장 초기화하면 IP가 기본값(DHCP)으로 돌아가고 관리자 비밀번호도 초기값이 됩니다. 일부 설정만 초기화하려면 [HTTP API 8.2절](../api/#82-재부팅공장-초기화)을 쓰십시오.

### 2.7 펌웨어 업그레이드

`StartFirmwareUpgrade`로 받은 주소에 펌웨어 파일(`.mkfw`)을 HTTP `POST`로 올립니다.

```xml
<tds:StartFirmwareUpgrade/>
```

```xml
<tds:StartFirmwareUpgradeResponse>
  <tds:UploadUri>http://192.168.0.100/api/v1/system/firmware/upload/7f3c...e21a</tds:UploadUri>
  <tds:UploadDelay>PT0S</tds:UploadDelay>
  <tds:ExpectedDownTime>PT180S</tds:ExpectedDownTime>
</tds:StartFirmwareUpgradeResponse>
```

```bash
curl -X POST -H "Content-Type: application/octet-stream" \
     --data-binary @MK-5535_v0.3.0.mkfw \
     "http://192.168.0.100/api/v1/system/firmware/upload/7f3c...e21a"
```

| 항목 | 내용 |
| --- | --- |
| `UploadUri` | 한 번만 쓸 수 있는 주소. 주소 안의 토큰이 인증을 대신하므로 따로 인증하지 않음 |
| 검사 | 서명과 해시를 확인한 뒤 플래시에 씀. 맞지 않는 파일은 거부하고 기존 펌웨어를 유지 |
| 시간 | 올리기부터 재부팅 전까지 약 15초, 재부팅 후 다시 연결까지 약 1~2분 (`ExpectedDownTime` 180초) |
| 업그레이드 중 | ONVIF 요청은 `503`, 새 RTSP 접속은 거부 |
| 설정 | 업그레이드해도 유지됨 |

### 2.8 기타

| 요청 | 내용 |
| --- | --- |
| `GetSystemUris` | 빈 응답 (HTTP로 받는 로그·백업 주소 없음) |
| `GetEndpointReference` | 장치 UUID (`urn:uuid:...`) |
| `GetWsdlUrl` | ONVIF WSDL 주소 |

## 3. Media2 서비스 (영상)

주소: `http://<IP>/onvif/media2_service`, 접두어 `tr2` = `http://www.onvif.org/ver20/media/wsdl`

Profile T·M 클라이언트와 최신 NVR은 Media2를 씁니다. Profile S만 지원하는 구형 NVR은 Media(ver10, 4장)를 씁니다. 두 서비스는 같은 프로파일과 설정을 보여 줍니다.

### 3.1 프로파일

프로파일 3개가 고정으로 있습니다. 새로 만들거나 지울 수 없고(`fixed="true"`), 안의 설정값은 바꿀 수 있습니다.

| 프로파일 | 영상 인코더 | 기본값 (MK-5535) | 기타 |
| --- | --- | --- | --- |
| `Profile_1` | `VideoEncoderConfig_0` | H.264 2592×1944 30fps 6144kbps | 오디오, PTZ, 분석, 메타데이터, 오디오 출력 |
| `Profile_2` | `VideoEncoderConfig_1` | H.264 640×480 30fps 1024kbps | 오디오, 오디오 출력 |
| `Profile_3` | `VideoEncoderConfig_2` | JPEG 640×480 15fps 2048kbps | 오디오, 오디오 출력 |

모든 프로파일이 같은 영상 소스(`VideoSourceConfig_0` → `VideoSource_0`)와 오디오(`AudioSourceConfig_0`, `AudioEncoderConfig_0`)를 씁니다.

**GetProfiles**

```xml
<tr2:GetProfiles><tr2:Type>All</tr2:Type></tr2:GetProfiles>
```

`Type`을 빼면 토큰만 오고, `All`이면 설정 전체가 옵니다. `VideoEncoder`처럼 필요한 것만 적을 수도 있습니다. `Token`을 넣으면 그 프로파일만 옵니다.

응답 (`Profile_1`, 일부):

```xml
<tr2:Profiles token="Profile_1" fixed="true">
  <tr2:Name>Profile1</tr2:Name>
  <tr2:Configurations>
    <tr2:VideoSource token="VideoSourceConfig_0">
      <tt:Name>VideoSourceConfig</tt:Name><tt:UseCount>3</tt:UseCount>
      <tt:SourceToken>VideoSource_0</tt:SourceToken>
      <tt:Bounds x="0" y="0" width="2592" height="1944"/>
    </tr2:VideoSource>
    <tr2:AudioSource token="AudioSourceConfig_0">...</tr2:AudioSource>
    <tr2:VideoEncoder token="VideoEncoderConfig_0" GovLength="30" Profile="High">
      <tt:Name>VideoEncoderConfig_0</tt:Name><tt:UseCount>1</tt:UseCount>
      <tt:Encoding>H264</tt:Encoding>
      <tt:Resolution><tt:Width>2592</tt:Width><tt:Height>1944</tt:Height></tt:Resolution>
      <tt:RateControl ConstantBitRate="false">
        <tt:FrameRateLimit>30.0</tt:FrameRateLimit><tt:BitrateLimit>6144</tt:BitrateLimit>
      </tt:RateControl>
      <tt:Multicast>...</tt:Multicast>
      <tt:Quality>5.00</tt:Quality>
    </tr2:VideoEncoder>
    <tr2:AudioEncoder token="AudioEncoderConfig_0">...</tr2:AudioEncoder>
    <tr2:Analytics token="VideoAnalytics_0">...</tr2:Analytics>
    <tr2:PTZ token="PTZConfig_0">...</tr2:PTZ>
    <tr2:Metadata token="MetadataConfig_0">...</tr2:Metadata>
    <tr2:AudioOutput token="AudioOutputConfig_0">...</tr2:AudioOutput>
    <tr2:AudioDecoder token="AudioDecoderConfig_0">...</tr2:AudioDecoder>
  </tr2:Configurations>
</tr2:Profiles>
```

### 3.2 스트림 주소 (GetStreamUri)

```xml
<tr2:GetStreamUri>
  <tr2:Protocol>RtspUnicast</tr2:Protocol>
  <tr2:ProfileToken>Profile_1</tr2:ProfileToken>
</tr2:GetStreamUri>
```

```xml
<tr2:GetStreamUriResponse><tr2:Uri>rtsp://192.168.0.100/Profile_1</tr2:Uri></tr2:GetStreamUriResponse>
```

| `Protocol` | 받는 주소 | 전송 |
| --- | --- | --- |
| `RtspUnicast` | `rtsp://<IP>/Profile_1` | RTP/UDP 또는 RTP/TCP (RTSP `SETUP`에서 고름) |
| `RTSP` | `rtsp://<IP>/Profile_1` | RTP/TCP (RTSP 연결 안에 섞어 보냄) |
| `RtspOverHttp` | `http://<IP>/Profile_1` | RTSP over HTTP 터널 (방화벽 환경) |
| `RtspMulticast` | `rtsp://<IP>/Profile_1` | 멀티캐스트. 웹의 RTSP 설정에서 멀티캐스트를 켰을 때만. 꺼져 있으면 `ter:InvalidStreamSetup` |

| 항목 | 내용 |
| --- | --- |
| RTSP 인증 | Digest (MD5), realm `mkin`. 사용자는 ONVIF와 같음. Basic은 웹에서 켤 때만 |
| RTSPS | `rtsps://<IP>:322/Profile_1` (GetStreamUri로는 주지 않음. 주소를 직접 쓰십시오) |
| 주소 유효 기간 | 바뀌지 않음 (재접속·재부팅 후에도 같음) |
| 추가한 프로파일 | `CreateProfile`이나 웹에서 추가한 프로파일은 `rtsp://<IP>/<프로파일 이름>` (v0.9.0부터). 이름을 경로로 쓸 수 없거나 다른 주소와 겹치면 `rtsp://<IP>/<토큰>`. 토큰 주소는 항상 받음 |
| 코덱 | 영상 H.264 / H.265 / JPEG, 오디오 G.711 μ-law (`PCMU`, 8kHz) |
| 메타데이터 | `Profile_1`에 메타데이터 트랙 (`application/vnd.onvif.metadata`, 6.5절) |
| 오디오 백채널 | RTSP `Require: www.onvif.org/ver20/backchannel`로 카메라 스피커에 소리 보내기 (Profile T) |

### 3.3 스냅샷 (GetSnapshotUri)

```xml
<tr2:GetSnapshotUri><tr2:ProfileToken>Profile_1</tr2:ProfileToken></tr2:GetSnapshotUri>
```

```xml
<tr2:GetSnapshotUriResponse><tr2:Uri>http://192.168.0.100/snapshot/Profile_1</tr2:Uri></tr2:GetSnapshotUriResponse>
```

이 주소를 HTTP Digest 인증으로 `GET`하면 JPEG 한 장이 옵니다. 해상도는 프로파일의 인코더 해상도와 같습니다.

```bash
curl --digest -u admin:비밀번호 -o snap.jpg http://192.168.0.100/snapshot/Profile_1
```

### 3.4 영상 인코더

| 요청 | 권한 |
| --- | --- |
| `GetVideoEncoderConfigurations` | User |
| `GetVideoEncoderConfigurationOptions` | User |
| `SetVideoEncoderConfiguration` | Operator |

**GetVideoEncoderConfigurationOptions** (`VideoEncoderConfig_0`)

```xml
<tr2:GetVideoEncoderConfigurationOptions>
  <tr2:ConfigurationToken>VideoEncoderConfig_0</tr2:ConfigurationToken>
</tr2:GetVideoEncoderConfigurationOptions>
```

```xml
<tr2:GetVideoEncoderConfigurationOptionsResponse>
  <tr2:Options GovLengthRange="1 120" FrameRatesSupported="30 25 20 15 10 5 1"
               ProfilesSupported="Baseline Main High" ConstantBitRateSupported="true">
    <tt:Encoding>H264</tt:Encoding>
    <tt:QualityRange><tt:Min>0</tt:Min><tt:Max>10</tt:Max></tt:QualityRange>
    <tt:ResolutionsAvailable><tt:Width>2592</tt:Width><tt:Height>1944</tt:Height></tt:ResolutionsAvailable>
    <tt:ResolutionsAvailable><tt:Width>2560</tt:Width><tt:Height>1440</tt:Height></tt:ResolutionsAvailable>
    <!-- … 320×240까지 16개 -->
    <tt:BitrateRange><tt:Min>64</tt:Min><tt:Max>16384</tt:Max></tt:BitrateRange>
  </tr2:Options>
  <tr2:Options GovLengthRange="1 120" FrameRatesSupported="30 25 20 15 10 5 1"
               ProfilesSupported="Main" ConstantBitRateSupported="true">
    <tt:Encoding>H265</tt:Encoding>
    <!-- 해상도·비트레이트는 H264와 같음 -->
  </tr2:Options>
</tr2:GetVideoEncoderConfigurationOptionsResponse>
```

스트림별 값 범위 (MK-5535):

| 항목 | 스트림 1 (`VideoEncoderConfig_0`) | 스트림 2 (`_1`) | 스트림 3 (`_2`) |
| --- | --- | --- | --- |
| `Encoding` | `H264` / `H265` / `JPEG` | 같음 | 같음 |
| `Resolution` | 2592×1944, 2560×1440, 2304×1296, 2048×1536, 1920×1200, 1920×1080, 1600×1200, 1280×960, 1280×720, 1024×768, 800×600, 704×576, 640×480, 640×360, 352×288, 320×240 | 스트림 1과 같음 | 스트림 1과 같음 |
| `FrameRateLimit` | 30, 25, 20, 15, 10, 5, 1 (MK-2525·MK-2625·MK-2532·MK-3590은 60도) | 같음 | 같음 |
| `BitrateLimit` (kbps) | 64~16384 | 같음 | 같음 |
| `GovLength` | 1~120 (JPEG는 없음) | 같음 | 같음 |
| `Profile` | H264: `Baseline` `Main` `High` / H265: `Main` (JPEG는 없음) | 같음 | 같음 |
| `ConstantBitRate` | `true`(CBR) / `false`(VBR) | 같음 | 같음 |
| `Quality` | 0~10 (VBR 화질). 기본 H264·H265 5, JPEG 7 | 같음 | 같음 |
| 기본값 | H.264 2592×1944 30fps 6144kbps | H.264 640×480 30fps 1024kbps | JPEG 640×480 15fps 2048kbps |

다른 모델의 해상도 목록은 [사용자 설명서 4.8.1](../#481-스트림)을 보십시오. MK-2625 / MK-5655는 스트림 2·3이 704×576 이하입니다.

세 스트림은 칩의 인코더 하나를 나눠 씁니다. 세 스트림의 화소율 합(가로×세로×fps)은 약 220M 화소/s 이하여야 하고, JPEG는 한 번에 한 스트림만 쓸 수 있습니다. MK-8515는 약 260M 화소/s이고 JPEG는 더하지 않습니다. `GetVideoEncoderConfigurationOptions`는 다른 두 스트림의 지금 설정을 뺀 남은 용량 안에 드는 코덱·해상도·프레임레이트만 줍니다(다른 스트림이 JPEG이면 `JPEG` 옵션이 없음). 항상 이것으로 확인하십시오.

**SetVideoEncoderConfiguration** (스트림 2를 H.265 640×360 15fps 512kbps로):

```xml
<tr2:SetVideoEncoderConfiguration>
  <tr2:Configuration token="VideoEncoderConfig_1" GovLength="30" Profile="Main">
    <tt:Name>VideoEncoderConfig_1</tt:Name>
    <tt:UseCount>1</tt:UseCount>
    <tt:Encoding>H265</tt:Encoding>
    <tt:Resolution><tt:Width>640</tt:Width><tt:Height>360</tt:Height></tt:Resolution>
    <tt:RateControl ConstantBitRate="false">
      <tt:FrameRateLimit>15</tt:FrameRateLimit>
      <tt:BitrateLimit>512</tt:BitrateLimit>
    </tt:RateControl>
    <tt:Quality>5</tt:Quality>
  </tr2:Configuration>
</tr2:SetVideoEncoderConfiguration>
```

```xml
<tr2:SetVideoEncoderConfigurationResponse/>
```

코덱을 바꾸면서 `Profile`을 보내지 않으면 H.264는 `High`, H.265는 `Main`이 됩니다(v0.9.4부터).

목록에 없는 값이나 인코더 용량을 넘는 값(예: 스트림 1이 2592×1944 30fps일 때 스트림 2에 2592×1944 30fps)을 보내면 `ter:InvalidArgVal` / `ter:ConfigModify`가 옵니다. 바꾸면 그 스트림을 보던 RTSP 클라이언트는 새 설정으로 다시 받습니다. 이벤트 `tns1:Media/ConfigurationChanged`가 나갑니다.

### 3.5 영상 소스 (회전·미러)

**GetVideoSourceConfigurationOptions** 응답:

```xml
<tr2:Options MaximumNumberOfProfiles="10">
  <tt:BoundsRange>
    <tt:XRange><tt:Min>0</tt:Min><tt:Max>0</tt:Max></tt:XRange>
    <tt:YRange><tt:Min>0</tt:Min><tt:Max>0</tt:Max></tt:YRange>
    <tt:WidthRange><tt:Min>2592</tt:Min><tt:Max>2592</tt:Max></tt:WidthRange>
    <tt:HeightRange><tt:Min>1944</tt:Min><tt:Max>1944</tt:Max></tt:HeightRange>
  </tt:BoundsRange>
  <tt:VideoSourceTokensAvailable>VideoSource_0</tt:VideoSourceTokensAvailable>
  <tt:Extension>
    <tt:Rotate Reboot="false" Mirror="true">
      <tt:Mode>ON</tt:Mode><tt:Mode>OFF</tt:Mode>
      <tt:DegreeList><tt:Items>0</tt:Items><tt:Items>90</tt:Items><tt:Items>180</tt:Items></tt:DegreeList>
    </tt:Rotate>
  </tt:Extension>
</tr2:Options>
```

**SetVideoSourceConfiguration** (180도 회전, 좌우 반전):

```xml
<tr2:SetVideoSourceConfiguration>
  <tr2:Configuration token="VideoSourceConfig_0">
    <tt:Name>VideoSourceConfig</tt:Name>
    <tt:UseCount>3</tt:UseCount>
    <tt:SourceToken>VideoSource_0</tt:SourceToken>
    <tt:Bounds x="0" y="0" width="2592" height="1944"/>
    <tt:Extension><tt:Rotate Mirror="true"><tt:Mode>ON</tt:Mode><tt:Degree>180</tt:Degree></tt:Rotate></tt:Extension>
  </tr2:Configuration>
</tr2:SetVideoSourceConfiguration>
```

| 항목 | 값 범위 |
| --- | --- |
| `Bounds` | 영상 전체로 고정 (잘라내기 없음) |
| `Rotate/Mode` | `ON` / `OFF` |
| `Rotate/Degree` | `0` / `90` / `180`. 90은 시계 방향(세로 영상)이며 H.264/H.265 스트림만 돌아갑니다. JPEG 스트림은 가로 그대로입니다. 90°일 때 인코더 해상도는 돌아간 크기(예 1080×1920)로 보입니다 |
| `Rotate@Mirror` | `true` / `false` (좌우 반전) |

### 3.6 OSD (화면 글자)

| 요청 | 권한 |
| --- | --- |
| `GetOSDs` / `GetOSDOptions` | User |
| `CreateOSD` / `SetOSD` / `DeleteOSD` | Operator |

**GetOSDOptions** 응답:

```xml
<tr2:OSDOptions>
  <tt:MaximumNumberOfOSDs Total="8"/>
  <tt:Type>Text</tt:Type>
  <tt:PositionOption>LowerLeft</tt:PositionOption>
  <tt:PositionOption>LowerRight</tt:PositionOption>
  <tt:PositionOption>UpperLeft</tt:PositionOption>
  <tt:PositionOption>UpperRight</tt:PositionOption>
  <tt:PositionOption>Custom</tt:PositionOption>
  <tt:TextOption>
    <tt:Type>Plain</tt:Type><tt:Type>Date</tt:Type><tt:Type>Time</tt:Type><tt:Type>DateAndTime</tt:Type>
    <tt:FontSizeRange><tt:Min>32</tt:Min><tt:Max>100</tt:Max></tt:FontSizeRange>
    <tt:DateFormat>yyyy-MM-dd</tt:DateFormat><tt:DateFormat>yyyy/MM/dd</tt:DateFormat>
    <tt:DateFormat>MM/dd/yyyy</tt:DateFormat><tt:DateFormat>dd/MM/yyyy</tt:DateFormat>
    <tt:TimeFormat>HH:mm:ss</tt:TimeFormat><tt:TimeFormat>hh:mm:ss tt</tt:TimeFormat>
  </tt:TextOption>
</tr2:OSDOptions>
```

**CreateOSD** (왼쪽 위에 날짜·시간):

```xml
<tr2:CreateOSD>
  <tr2:OSD token="">
    <tt:VideoSourceConfigurationToken>VideoSourceConfig_0</tt:VideoSourceConfigurationToken>
    <tt:Type>Text</tt:Type>
    <tt:Position><tt:Type>UpperLeft</tt:Type></tt:Position>
    <tt:TextString>
      <tt:Type>DateAndTime</tt:Type>
      <tt:DateFormat>yyyy-MM-dd</tt:DateFormat>
      <tt:TimeFormat>HH:mm:ss</tt:TimeFormat>
      <tt:FontSize>32</tt:FontSize>
    </tt:TextString>
  </tr2:OSD>
</tr2:CreateOSD>
```

```xml
<tr2:CreateOSDResponse><tr2:OSDToken>OSD_1</tr2:OSDToken></tr2:CreateOSDResponse>
```

**CreateOSD** (원하는 위치에 한글 글자):

```xml
<tr2:CreateOSD>
  <tr2:OSD token="">
    <tt:VideoSourceConfigurationToken>VideoSourceConfig_0</tt:VideoSourceConfigurationToken>
    <tt:Type>Text</tt:Type>
    <tt:Position><tt:Type>Custom</tt:Type><tt:Pos x="-0.9" y="-0.8"/></tt:Position>
    <tt:TextString>
      <tt:Type>Plain</tt:Type>
      <tt:FontSize>32</tt:FontSize>
      <tt:PlainText>정문 카메라</tt:PlainText>
    </tt:TextString>
  </tr2:OSD>
</tr2:CreateOSD>
```

| 항목 | 값 범위 |
| --- | --- |
| OSD 수 | 최대 8개 |
| `Position/Type` | `UpperLeft` `UpperRight` `LowerLeft` `LowerRight` `Custom` |
| `Pos` (`Custom`일 때) | x·y 각 -1~1. 가운데가 (0,0), 왼쪽 아래가 (-1,-1), 위쪽이 + |
| `TextString/Type` | `Plain`(글자) `Date` `Time` `DateAndTime` |
| `PlainText` | UTF-8, 한글 가능 |
| `FontSize` | 32~100 (기본 50) |
| `DateFormat` | `yyyy-MM-dd` `yyyy/MM/dd` `MM/dd/yyyy` `dd/MM/yyyy` |
| `TimeFormat` | `HH:mm:ss`(24시간) `hh:mm:ss tt`(오전·오후) |

OSD는 모든 스트림 영상에 함께 그려집니다. 웹 화면에서 만든 "렌즈 동작"(줌·포커스 중 표시) OSD는 ONVIF에서 빈 `Plain` 글자로 보입니다.

### 3.7 프라이버시 마스크

| 요청 | 권한 |
| --- | --- |
| `GetMasks` / `GetMaskOptions` | User |
| `CreateMask` / `SetMask` / `DeleteMask` | Operator |

**GetMaskOptions** 응답:

```xml
<tr2:Options RectangleOnly="true" SingleColorOnly="false">
  <tr2:MaxMasks>4</tr2:MaxMasks>
  <tr2:MaxPoints>4</tr2:MaxPoints>
  <tr2:Types>Color</tr2:Types>
  <tr2:Color>
    <tt:ColorList X="16.00" Y="128.00" Z="128.00" Colorspace="http://www.onvif.org/ver10/colorspace/YCbCr"/>
    <tt:ColorList X="128.00" Y="128.00" Z="128.00" Colorspace="http://www.onvif.org/ver10/colorspace/YCbCr"/>
    <tt:ColorList X="235.00" Y="128.00" Z="128.00" Colorspace="http://www.onvif.org/ver10/colorspace/YCbCr"/>
  </tr2:Color>
</tr2:Options>
```

**CreateMask** (왼쪽 위 사각형을 검은색으로):

```xml
<tr2:CreateMask>
  <tr2:Mask token="">
    <tr2:ConfigurationToken>VideoSourceConfig_0</tr2:ConfigurationToken>
    <tr2:Polygon>
      <tt:Point x="-0.5" y="0.5"/><tt:Point x="0" y="0.5"/>
      <tt:Point x="0" y="0"/><tt:Point x="-0.5" y="0"/>
    </tr2:Polygon>
    <tr2:Type>Color</tr2:Type>
    <tr2:Color X="16" Y="128" Z="128" Colorspace="http://www.onvif.org/ver10/colorspace/YCbCr"/>
    <tr2:Enabled>true</tr2:Enabled>
  </tr2:Mask>
</tr2:CreateMask>
```

```xml
<tr2:CreateMaskResponse><tr2:Token>Mask_1</tr2:Token></tr2:CreateMaskResponse>
```

| 항목 | 값 범위 |
| --- | --- |
| 마스크 수 | 최대 4개 (ISP 사각형 32개를 AI 영상 객체 박스와 나눠 씀) |
| `Polygon` | 꼭짓점 4개, 축에 나란한 사각형만. 좌표 -1~1 (OSD와 같음) |
| `Type` | `Color` |
| `Color` | YCbCr 3가지: 검정 `16,128,128`, 회색 `128,128,128`, 흰색 `235,128,128` |

### 3.8 오디오

| 설정 | 값 |
| --- | --- |
| `AudioEncoderConfig_0` | `PCMU` (G.711 μ-law), 64kbps, 8kHz 고정 |
| `AudioOutputConfig_0` | 카메라 스피커 (RTSP 백채널로 소리를 받음) |
| `AudioDecoderConfig_0` | 백채널 디코더 (`PCMU`) |

**GetAudioEncoderConfigurationOptions** 응답:

```xml
<tr2:Options>
  <tt:Encoding>PCMU</tt:Encoding>
  <tt:BitrateList><tt:Items>64</tt:Items></tt:BitrateList>
  <tt:SampleRateList><tt:Items>8</tt:Items></tt:SampleRateList>
</tr2:Options>
```

마이크를 끄거나 볼륨을 바꾸는 것은 웹이나 HTTP API에서 합니다.

### 3.9 메타데이터 설정

`Profile_1`의 `MetadataConfig_0`이 RTSP 메타데이터 트랙에 무엇을 넣을지 정합니다.

```xml
<tr2:Metadata token="MetadataConfig_0">
  <tt:Name>MetadataConfig</tt:Name>
  <tt:UseCount>1</tt:UseCount>
  <tt:Events>
    <tt:Filter>
      <wsnt:TopicExpression Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:RuleEngine//.|tns1:VideoSource//.|tns1:Device//.</wsnt:TopicExpression>
    </tt:Filter>
  </tt:Events>
  <tt:Analytics>true</tt:Analytics>
  <tt:SessionTimeout>PT60S</tt:SessionTimeout>
</tr2:Metadata>
```

| 항목 | 내용 |
| --- | --- |
| `Events` | 넣을 이벤트 토픽. 빼면 이벤트를 넣지 않음 |
| `Analytics` | `true`이면 AI 객체 위치(`tt:VideoAnalytics`)를 넣음 |

`SetMetadataConfiguration`으로 바꿀 수 있습니다(Operator).

### 3.10 멀티캐스트

웹(또는 HTTP API)의 RTSP 설정에서 멀티캐스트를 켜면 다음이 동작합니다.

| 요청 | 내용 |
| --- | --- |
| `GetStreamUri` `RtspMulticast` | 멀티캐스트 RTSP 주소 |
| `StartMulticastStreaming` / `StopMulticastStreaming` | RTSP 연결 없이 멀티캐스트 송신 시작·정지 |
| 인코더 설정의 `Multicast` | 그룹 주소, 포트, TTL, `AutoStart`(켜질 때 바로 송신) |

꺼져 있으면 `GetServiceCapabilities`의 `RTPMulticast`가 `false`이고, 위 요청은 `ter:InvalidStreamSetup`으로 거부됩니다.

## 4. Media 서비스 (ver10)

주소: `http://<IP>/onvif/media_service`, 접두어 `trt` = `http://www.onvif.org/ver10/media/wsdl`

Profile S 클라이언트용입니다. 프로파일과 설정은 Media2와 같습니다.

| 요청 | 내용 |
| --- | --- |
| `GetProfiles` / `GetProfile` | 프로파일 (`Profile_1`~`_3`) |
| `GetStreamUri` | RTSP 주소 |
| `GetSnapshotUri` | 스냅샷 주소 |
| `GetVideoSources` | 영상 소스 (해상도, 프레임레이트, Imaging 값). 프레임레이트는 장비의 시스템 주파수 기준: 60Hz 30(60fps 모델 60), 50Hz 25(50). 시스템 주파수는 웹·HTTP API에서 바꿈 |
| `GetVideoEncoderConfiguration(s)` / `…Options` / `SetVideoEncoderConfiguration` | 인코더 (Media2와 같은 값 범위. JPEG·H.264만 표현 가능) |
| `GetAudio…` / `GetMetadata…` / `GetVideoAnalytics…` | 오디오, 메타데이터, 분석 설정 |

**GetStreamUri**

```xml
<trt:GetStreamUri>
  <trt:StreamSetup>
    <tt:Stream>RTP-Unicast</tt:Stream>
    <tt:Transport><tt:Protocol>RTSP</tt:Protocol></tt:Transport>
  </trt:StreamSetup>
  <trt:ProfileToken>Profile_1</trt:ProfileToken>
</trt:GetStreamUri>
```

```xml
<trt:GetStreamUriResponse>
  <trt:MediaUri>
    <tt:Uri>rtsp://192.168.0.100/Profile_1</tt:Uri>
    <tt:InvalidAfterConnect>false</tt:InvalidAfterConnect>
    <tt:InvalidAfterReboot>false</tt:InvalidAfterReboot>
    <tt:Timeout>PT0S</tt:Timeout>
  </trt:MediaUri>
</trt:GetStreamUriResponse>
```

| `Stream` / `Transport/Protocol` | 결과 |
| --- | --- |
| `RTP-Unicast` / `UDP`, `RTSP` | `rtsp://<IP>/Profile_N` |
| `RTP-Unicast` / `HTTP` | `http://<IP>/Profile_N` (RTSP over HTTP) |
| `RTP-Multicast` / `UDP` | 멀티캐스트가 켜져 있을 때만 |

H.265 스트림은 Media(ver10) 스키마로 표현할 수 없어 Media2로 보셔야 정확합니다. RTSP 주소는 같으므로 영상은 그대로 받을 수 있습니다.

## 5. Imaging 서비스

주소: `http://<IP>/onvif/image_service`, 접두어 `timg` = `http://www.onvif.org/ver20/imaging/wsdl`. 영상 소스 토큰은 `VideoSource_0`입니다.

| 요청 | 권한 |
| --- | --- |
| `GetImagingSettings` / `GetOptions` / `GetMoveOptions` / `GetStatus` | User |
| `SetImagingSettings` / `Move` / `Stop` | Operator |

### 5.1 영상 조정 값

**GetImagingSettings** 응답:

```xml
<timg:ImagingSettings>
  <tt:BacklightCompensation><tt:Mode>OFF</tt:Mode><tt:Level>0.0</tt:Level></tt:BacklightCompensation>
  <tt:Brightness>100.0</tt:Brightness>
  <tt:ColorSaturation>180.0</tt:ColorSaturation>
  <tt:Contrast>64.0</tt:Contrast>
  <tt:Exposure>
    <tt:Mode>AUTO</tt:Mode>
    <tt:Priority>LowNoise</tt:Priority>
    <tt:MinExposureTime>33.3</tt:MinExposureTime>
    <tt:MaxExposureTime>33333.0</tt:MaxExposureTime>
    <tt:MinGain>0.0</tt:MinGain><tt:MaxGain>255.0</tt:MaxGain>
    <tt:MinIris>-20.0</tt:MinIris><tt:MaxIris>0.0</tt:MaxIris>
    <tt:ExposureTime>33333.0</tt:ExposureTime><tt:Gain>0.0</tt:Gain><tt:Iris>0.0</tt:Iris>
  </tt:Exposure>
  <tt:Focus><tt:AutoFocusMode>MANUAL</tt:AutoFocusMode><tt:DefaultSpeed>0.0</tt:DefaultSpeed></tt:Focus>
  <tt:IrCutFilter>AUTO</tt:IrCutFilter>
  <tt:Sharpness>128.0</tt:Sharpness>
  <tt:WhiteBalance><tt:Mode>AUTO</tt:Mode><tt:CrGain>0.0</tt:CrGain><tt:CbGain>0.0</tt:CbGain></tt:WhiteBalance>
</timg:ImagingSettings>
```

**SetImagingSettings** (밝기 128, 주간 고정). 바꿀 항목만 보내면 나머지는 그대로입니다.

```xml
<timg:SetImagingSettings>
  <timg:VideoSourceToken>VideoSource_0</timg:VideoSourceToken>
  <timg:ImagingSettings>
    <tt:Brightness>128</tt:Brightness>
    <tt:IrCutFilter>ON</tt:IrCutFilter>
  </timg:ImagingSettings>
  <timg:ForcePersistence>true</timg:ForcePersistence>
</timg:SetImagingSettings>
```

```xml
<timg:SetImagingSettingsResponse/>
```

값 범위 (`GetOptions` 응답 기준):

| 항목 | 값 범위 | 기본값 |
| --- | --- | --- |
| `Brightness` | 0~255 | 100 |
| `ColorSaturation` | 0~255. v0.9.6부터 저장만 되고 영상에는 쓰지 않음(색의 진하기는 웹이나 HTTP API의 자동 화이트밸런스 R·G·B 게인으로 조정) | 180 (MK-2525·MK-2625 140, MK-2532 128) |
| `Contrast` | 0~255 | 64 |
| `Sharpness` | 0~255 | 128 |
| `BacklightCompensation/Mode` | `OFF` / `ON` | `OFF` |
| `BacklightCompensation/Level` | 0~100 | 0 |
| `Exposure/Mode` | `AUTO` / `MANUAL` | `AUTO` |
| `Exposure/Priority` | `LowNoise` / `FrameRate` | `LowNoise` |
| `Min/MaxExposureTime`, `ExposureTime` | 10~1000000 (μs) | 33.3 / 33333 |
| `Min/MaxGain`, `Gain` | 0~255 | 0 / 255 |
| `Min/MaxIris`, `Iris` | -22~0 (dB, 0이 가장 열림. DC 아이리스 모델) | -20 / 0 |
| `Focus/AutoFocusMode` | `AUTO` / `MANUAL` (전동 포커스 모델) | `MANUAL` |
| `IrCutFilter` | `ON`(주간 컬러) / `OFF`(야간 흑백) / `AUTO`(게인, 조도 센서, 스케줄 중 웹에서 고른 방식) | `AUTO` |
| `WhiteBalance/Mode` | `AUTO` / `MANUAL` | `AUTO` |
| `WhiteBalance/CrGain`, `CbGain` | 0~255 (`MANUAL`일 때) | |

범위 밖 값은 `ter:InvalidArgVal` / `ter:SettingsInvalid`로 거부합니다.

WDR, Defog, DNR, 자동 화이트밸런스 게인, 주야간 전환 시간 같은 세부 설정은 ONVIF 항목에 없어 웹이나 HTTP API(5.5절 `ext`)에서 바꿉니다.

### 5.2 포커스 이동

전동 포커스 모델에서 동작합니다.

**GetMoveOptions** 응답:

```xml
<timg:MoveOptions>
  <tt:Absolute>
    <tt:Position><tt:Min>0.00</tt:Min><tt:Max>1.00</tt:Max></tt:Position>
    <tt:Speed><tt:Min>0.00</tt:Min><tt:Max>1.00</tt:Max></tt:Speed>
  </tt:Absolute>
  <tt:Continuous><tt:Speed><tt:Min>-1.00</tt:Min><tt:Max>1.00</tt:Max></tt:Speed></tt:Continuous>
</timg:MoveOptions>
```

**Move** (연속 이동, +는 먼 쪽) → **Stop**

```xml
<timg:Move>
  <timg:VideoSourceToken>VideoSource_0</timg:VideoSourceToken>
  <timg:Focus><tt:Continuous><tt:Speed>0.5</tt:Speed></tt:Continuous></timg:Focus>
</timg:Move>
```

```xml
<timg:Stop><timg:VideoSourceToken>VideoSource_0</timg:VideoSourceToken></timg:Stop>
```

**GetStatus** 응답:

```xml
<timg:Status>
  <tt:FocusStatus20><tt:Position>0.0</tt:Position><tt:MoveStatus>IDLE</tt:MoveStatus></tt:FocusStatus20>
</timg:Status>
```

`MoveStatus`: `IDLE` / `MOVING` / `UNKNOWN`

## 6. Event 서비스

주소: `http://<IP>/onvif/event_service`, 접두어 `tev` = `http://www.onvif.org/ver10/events/wsdl`

이벤트를 받는 방법은 네 가지입니다.

| 방법 | 내용 |
| --- | --- |
| **Pull-point** (권장) | 클라이언트가 `PullMessages`로 가져감. 방화벽·NAT에 강함 |
| Basic Notification | `Subscribe`로 클라이언트 주소를 알려 주면 카메라가 `Notify`를 보냄 |
| RTSP 메타데이터 | `Profile_1` RTSP 메타데이터 트랙 안의 `tt:Event` (3.9절) |
| MQTT (Profile M) | 이벤트 브로커에 발행 (6.4절) |

**GetServiceCapabilities** 응답:

```xml
<tev:Capabilities WSSubscriptionPolicySupport="true" WSPullPointSupport="true"
    WSPausableSubscriptionManagerInterfaceSupport="false" MaxNotificationProducers="10"
    MaxPullPoints="10" PersistentNotificationStorage="false"
    EventBrokerProtocols="mqtt mqtts" MaxEventBrokers="2" MetadataOverMQTT="false"/>
```

### 6.1 이벤트 토픽

`GetEventProperties`가 아래 토픽을 알려 줍니다. "상태" 이벤트는 구독하자마자 현재 값이 `PropertyOperation="Initialized"`로 한 번 오고, 바뀔 때마다 `Changed`로 옵니다.

| 토픽 | Source | Data | 종류 |
| --- | --- | --- | --- |
| `tns1:VideoSource/MotionAlarm` | `Source` (영상 소스) | `State` (bool) | 상태 |
| `tns1:RuleEngine/CellMotionDetector/Motion` | `VideoSourceConfigurationToken`, `VideoAnalyticsConfigurationToken`, `Rule` | `IsMotion` (bool) | 상태 |
| `tns1:RuleEngine/FieldDetector/ObjectsInside` | 같음 (`Rule` = AI 영역 이름) | `IsInside` (bool), `ImageRef` | 상태 (AI 침입) |
| `tns1:RuleEngine/LoiteringDetector/ObjectIsLoitering` | 같음 | `IsLoitering` (bool), `ImageRef` | 상태 (AI 배회) |
| `tns1:RuleEngine/LineDetector/Crossed` | 같음 (`Rule` = AI 라인 이름) | `ObjectId`, `Direction`, `ImageRef` | 순간 (AI 라인 통과) |
| `tns1:RuleEngine/ObjectAppearing` | 같음 | `ObjectId`, `ImageRef` | 순간 (AI 나타남) |
| `tns1:RuleEngine/ObjectsMissing` | 같음 | `ObjectId`, `ImageRef` | 순간 (AI 사라짐) |
| `tns1:RuleEngine/mk:ObjectDetector/ObjectDetected` | `VideoSourceConfigurationToken` | `IsDetected` (감지된 종류) | 상태 (AI 객체 있음) |
| `tns1:RuleEngine/AudioDetector/Class` | `AudioSource` (오디오 소스 토큰), `Rule` (`ScreamDetector`) | `Class` (`tt:StringList`, `scream`), `Score` (`tt:FloatList`, 0~1), `Loudness` (dBFS) | 순간 (비명 감지, 마이크가 있는 모델) |
| `tns1:VideoSource/GlobalSceneChange/ImagingService` | `Source` | `State` (bool) | 상태 (화면 가림·급변) |
| `tns1:VideoSource/SignalLoss` | `Source` | `State` (bool) | 상태 (영상 신호 없음) |
| `tns1:VideoSource/DayNightVision` | `VideoSourceToken` | `State` (bool, `true`=야간) | 상태 |
| `tns1:Device/Trigger/DigitalInput` | `InputToken` | `LogicalState` (bool) | 상태 (센서 입력) |
| `tns1:Device/Trigger/Relay` | `RelayToken` | `LogicalState` (`active`/`inactive`) | 상태 (릴레이 출력) |
| `tns1:Device/HardwareFailure/StorageFailure` | `Token` (`SD_0`) | `Failed` (bool) | 상태 (SD 카드 이상) |
| `tns1:Device/mk:Recording/State` | `Token` | `State` (bool, 녹화 중) | 상태 |
| `tns1:Device/mk:Ddns/Status` | `Provider` | `Result` | 상태 (DDNS 갱신 결과) |
| `tns1:Media/ProfileChanged` | `Token` | | 순간 |
| `tns1:Media/ConfigurationChanged` | `Token`, `Type` | | 순간 |
| `tns1:PTZController/PTZPresets/PresetReached` | `PTZConfigurationToken` | `PresetToken` | 순간 |

`mk:`가 붙은 토픽은 MK 시리즈 확장입니다(`xmlns:mk`는 `GetEventProperties` 응답에 있음). 표준 토픽만 다루는 NVR은 무시해도 됩니다.

- 비명 감지 이벤트는 ONVIF Analytics 규격 Annex H.1의 오디오 분류 이벤트 형식입니다. 웹 **설정 › 이벤트 › 오디오 감지**나 [HTTP API 6.6절](../api/#66-오디오-감지-비명)에서 켭니다(ONVIF 분석 규칙으로는 설정하지 않음). 마이크가 꺼져 있으면 오지 않습니다.
- AI 규칙 이벤트에 '모션 감지 연동'을 켜면(웹 **설정 › 이벤트 › AI 객체 감지**의 규칙 이벤트 표), 그 이벤트가 날 때 `CellMotionDetector/Motion`과 `VideoSource/MotionAlarm`도 `true`가 됩니다. 영역 침입·배회는 이어지는 동안, 나타남·사라짐·라인 통과는 3초 동안입니다. 모션 이벤트만 받는 NVR에서 AI 이벤트로 녹화할 때 씁니다.

### 6.2 Pull-point 구독

**1) CreatePullPointSubscription**

```xml
<tev:CreatePullPointSubscription>
  <tev:InitialTerminationTime>PT60S</tev:InitialTerminationTime>
</tev:CreatePullPointSubscription>
```

필터를 넣으면 원하는 토픽만 받습니다.

```xml
<tev:CreatePullPointSubscription>
  <tev:Filter>
    <wsnt:TopicExpression Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:RuleEngine//.|tns1:Device/Trigger//.</wsnt:TopicExpression>
  </tev:Filter>
  <tev:InitialTerminationTime>PT60S</tev:InitialTerminationTime>
</tev:CreatePullPointSubscription>
```

응답:

```xml
<tev:CreatePullPointSubscriptionResponse>
  <tev:SubscriptionReference>
    <wsa:Address>http://192.168.0.100/event_service/1</wsa:Address>
  </tev:SubscriptionReference>
  <wsnt:CurrentTime>2026-12-11T05:16:14Z</wsnt:CurrentTime>
  <wsnt:TerminationTime>2026-12-11T05:17:14Z</wsnt:TerminationTime>
</tev:CreatePullPointSubscriptionResponse>
```

이후 `PullMessages`·`Renew`·`Unsubscribe`는 `wsa:Address`(`/event_service/1`)로 보냅니다.

**2) PullMessages** (반복)

```xml
<tev:PullMessages>
  <tev:Timeout>PT2S</tev:Timeout>
  <tev:MessageLimit>20</tev:MessageLimit>
</tev:PullMessages>
```

이벤트가 없으면 `Timeout`까지 기다렸다가 빈 응답을 줍니다. 릴레이가 켜졌을 때의 응답:

```xml
<tev:PullMessagesResponse>
  <tev:CurrentTime>2026-12-11T05:16:47Z</tev:CurrentTime>
  <tev:TerminationTime>2026-12-11T05:26:47Z</tev:TerminationTime>
  <wsnt:NotificationMessage>
    <wsnt:Topic Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:Device/Trigger/Relay</wsnt:Topic>
    <wsnt:Message>
      <tt:Message UtcTime="2026-12-11T05:16:46Z" PropertyOperation="Changed">
        <tt:Source><tt:SimpleItem Name="RelayToken" Value="RelayOutput_0"/></tt:Source>
        <tt:Data><tt:SimpleItem Name="LogicalState" Value="active"/></tt:Data>
      </tt:Message>
    </wsnt:Message>
  </wsnt:NotificationMessage>
</tev:PullMessagesResponse>
```

AI 침입 이벤트 예:

```xml
<wsnt:NotificationMessage>
  <wsnt:Topic Dialect="http://www.onvif.org/ver10/tev/topicExpression/ConcreteSet">tns1:RuleEngine/FieldDetector/ObjectsInside</wsnt:Topic>
  <wsnt:Message>
    <tt:Message UtcTime="2026-12-11T05:20:03Z" PropertyOperation="Changed">
      <tt:Source>
        <tt:SimpleItem Name="VideoSourceConfigurationToken" Value="VideoSourceConfig_0"/>
        <tt:SimpleItem Name="VideoAnalyticsConfigurationToken" Value="VideoAnalytics_0"/>
        <tt:SimpleItem Name="Rule" Value="Gate"/>
      </tt:Source>
      <tt:Data>
        <tt:SimpleItem Name="IsInside" Value="true"/>
        <tt:SimpleItem Name="ImageRef" Value="http://192.168.0.100/snapshot/object/1796810745120.jpg"/>
      </tt:Data>
    </tt:Message>
  </wsnt:Message>
</wsnt:NotificationMessage>
```

`ImageRef`(`xs:anyURI`)는 이벤트를 일으킨 객체의 스냅샷 주소입니다. 침입·배회는 그 영역에 처음 들어온 객체입니다. 객체 스냅샷이 꺼져 있으면 빈 값입니다. 이미지는 Digest 인증(User 이상)으로 받습니다:

```bash
curl --digest -u admin:비밀번호 -o obj.jpg http://192.168.0.100/snapshot/object/1796810745120.jpg
```

객체 스냅샷은 ONVIF 설정이 아니라 웹 화면(**설정 › 이벤트 › AI 객체 감지 › 객체 스냅샷**)이나 [HTTP API 6.5절](../api/#65-ai모션)에서 켭니다. 카메라 메모리에 최근 50장까지만 남으므로 이벤트를 받으면 바로 가져가십시오.

**3) Renew / Unsubscribe**

```xml
<wsnt:Renew><wsnt:TerminationTime>PT120S</wsnt:TerminationTime></wsnt:Renew>
```

```xml
<wsnt:Unsubscribe/>
```

| 항목 | 내용 |
| --- | --- |
| 유지 시간 | `PullMessages`나 `Renew`를 받을 때마다 연장됨. 연장 길이는 웹의 ONVIF 설정 "구독 최대 유지 시간"(기본 600초) |
| 끝난 구독 | `TerminationTime`이 지나면 지워짐. 그 주소로 보내면 Fault |
| 구독 수 | 최대 10개 (웹에서 1~100으로 바꿀 수 있음). 넘으면 새 구독을 거부 |
| `SetSynchronizationPoint` | 지원. 상태 이벤트의 현재 값을 다시 보냄 |

### 6.3 Basic Notification

```xml
<wsnt:Subscribe>
  <wsnt:ConsumerReference><wsa:Address>http://192.168.0.10:8080/onvif-events</wsa:Address></wsnt:ConsumerReference>
  <wsnt:InitialTerminationTime>PT600S</wsnt:InitialTerminationTime>
</wsnt:Subscribe>
```

카메라가 이벤트마다 `ConsumerReference` 주소로 `wsnt:Notify`를 `POST`합니다. 유지하려면 `Renew`를 보내십시오.

- 수신 서버가 연결되지 않거나 응답하지 않으면 그 서버로 보내는 것을 10초 동안 멈추고, 실패가 이어지면 20초, 40초, 최대 60초로 늘립니다(v0.9.8-5eae135부터). 멈춘 동안의 이벤트는 버리고 나중에 다시 보내지 않으므로, 서버가 돌아오면 `SetSynchronizationPoint`로 상태 이벤트의 현재 값을 다시 받으십시오.
- 전송을 기다리는 이벤트는 256개까지 쌓이며, 넘치면 오래된 것부터 버립니다. 이벤트를 놓치면 안 되면 Pull-point(6.2절)를 쓰십시오.
- 이전 펌웨어에서는 응답하지 않는 수신 서버가 있으면 다른 ONVIF 요청의 응답까지 늦어지거나 멈출 수 있었습니다.

### 6.4 MQTT 이벤트 브로커 (Profile M)

카메라가 이벤트를 MQTT 브로커에 직접 발행합니다. 브로커는 최대 2개입니다.

| 요청 | 권한 |
| --- | --- |
| `GetEventBrokers` | User |
| `AddEventBroker` / `DeleteEventBroker` | Administrator |

**AddEventBroker**

```xml
<tev:AddEventBroker>
  <tev:EventBroker>
    <tt:Address>mqtt://192.168.0.10:1883</tt:Address>
    <tt:TopicPrefix>site1/cam01</tt:TopicPrefix>
    <tt:UserName>cam01</tt:UserName>
    <tt:Password>BrokerPw#123</tt:Password>
    <tt:QoS>1</tt:QoS>
  </tev:EventBroker>
</tev:AddEventBroker>
```

**GetEventBrokers** 응답 (비밀번호는 오지 않음):

```xml
<tev:GetEventBrokersResponse>
  <tev:EventBroker>
    <tev:Address>mqtt://192.168.0.10:1883</tev:Address>
    <tev:TopicPrefix>site1/cam01</tev:TopicPrefix>
    <tev:UserName>cam01</tev:UserName>
    <tev:QoS>1</tev:QoS>
    <tev:Status>Connecting</tev:Status>
  </tev:EventBroker>
</tev:GetEventBrokersResponse>
```

**DeleteEventBroker**: `<tev:Address>mqtt://192.168.0.10:1883</tev:Address>`

| 항목 | 값 범위 |
| --- | --- |
| `Address` | `mqtt://호스트[:포트]` 또는 `mqtts://호스트[:포트]` (TLS. 서버 인증서는 HTTP API나 웹에서 CA 인증서를 넣었을 때만 검증). 포트를 빼면 1883 / 8883 |
| `TopicPrefix` | 1~128자, `#` `+` 금지 (필수) |
| `UserName` / `Password` | 64자 / 128자 이하 |
| `QoS` | 0 / 1 / 2 |
| `Status` | `Connecting` / `Connected` / `Offline` |

MQTT 토픽은 ONVIF 규격(Core 9.12)의 `onvif-ej` 형식입니다. `<TopicPrefix>/onvif-ej/<토픽에서 tns1: 뺀 것>/&<Source 값>`

예: 릴레이 출력 → `site1/cam01/onvif-ej/Device/Trigger/Relay/&RelayOutput_0`

메시지 본문은 ONVIF 이벤트 JSON(`onvif-ej`)입니다. 발행할 이벤트 고르기, 서버 CA 인증서, AI 객체 메타데이터 발행은 [HTTP API 7.6절](../api/#76-mqtt)에서 정합니다.

## 7. DeviceIO 서비스

주소: `http://<IP>/onvif/deviceio_service`, 접두어 `tmd` = `http://www.onvif.org/ver10/deviceIO/wsdl`

**GetServiceCapabilities** 응답:

```xml
<tmd:Capabilities VideoSources="1" VideoOutputs="0" AudioSources="1" AudioOutputs="1"
                  RelayOutputs="1" SerialPorts="0" DigitalInputs="1" DigitalInputOptions="true"/>
```

### 7.1 센서 입력

```xml
<tmd:GetDigitalInputsResponse>
  <tmd:DigitalInputs token="DigitalInput_0" IdleState="open"/>
</tmd:GetDigitalInputsResponse>
```

`SetDigitalInputConfigurations`로 `IdleState`(`open` = 평상시 열림(NO), `closed` = 평상시 닫힘(NC))를 바꿉니다(Operator). 입력이 바뀌면 `tns1:Device/Trigger/DigitalInput` 이벤트가 나갑니다.

### 7.2 릴레이 출력

**GetRelayOutputOptions** 응답:

```xml
<tmd:RelayOutputOptions token="RelayOutput_0">
  <tmd:Mode>Monostable</tmd:Mode>
  <tmd:Mode>Bistable</tmd:Mode>
  <tmd:DelayTimes>1 60</tmd:DelayTimes>
  <tmd:Discrete>false</tmd:Discrete>
</tmd:RelayOutputOptions>
```

**SetRelayOutputSettings** (켜면 5초 뒤 자동으로 꺼짐):

```xml
<tmd:SetRelayOutputSettings>
  <tmd:RelayOutput token="RelayOutput_0">
    <tt:Properties>
      <tt:Mode>Monostable</tt:Mode>
      <tt:DelayTime>PT5S</tt:DelayTime>
      <tt:IdleState>open</tt:IdleState>
    </tt:Properties>
  </tmd:RelayOutput>
</tmd:SetRelayOutputSettings>
```

**SetRelayOutputState** (Operator):

```xml
<tmd:SetRelayOutputState>
  <tmd:RelayOutputToken>RelayOutput_0</tmd:RelayOutputToken>
  <tmd:LogicalState>active</tmd:LogicalState>
</tmd:SetRelayOutputState>
```

```xml
<tmd:SetRelayOutputStateResponse/>
```

| 항목 | 값 범위 |
| --- | --- |
| `Mode` | `Monostable`(켠 뒤 `DelayTime`이 지나면 꺼짐) / `Bistable`(끌 때까지 유지) |
| `DelayTime` | 1~60초 (`PT1S`~`PT60S`) |
| `IdleState` | `open` / `closed` (꺼진 상태의 접점) |
| `LogicalState` | `active` / `inactive` |

### 7.3 오디오 출력

`GetAudioOutputs`는 `AudioOutput_0`(카메라 스피커)을 알려 줍니다. 소리는 RTSP 백채널(3.2절)로 보냅니다. `GetAudioOutputConfiguration(s)`, `SetAudioOutputConfiguration`으로 출력 볼륨(`OutputLevel` 0~100)을 바꿉니다.

## 8. PTZ 서비스 (전동 줌)

주소: `http://<IP>/onvif/ptz_service`, 접두어 `tptz` = `http://www.onvif.org/ver20/ptz/wsdl`

전동 줌 렌즈 모델에서 동작합니다. 팬·틸트는 없고 **줌 축만** 있습니다. 프로파일 토큰은 `Profile_1`입니다.

| 요청 | 권한 |
| --- | --- |
| `GetNodes` / `GetNode` / `GetConfigurations` / `GetConfigurationOptions` / `GetStatus` / `GetPresets` | User |
| `ContinuousMove` / `AbsoluteMove` / `RelativeMove` / `Stop` | Operator |
| `SetPreset` / `GotoPreset` / `RemovePreset` / `GotoHomePosition` / `SetHomePosition` | Operator |

### 8.1 노드와 좌표

**GetNodes** 응답:

```xml
<tptz:PTZNode token="PTZNode_0" FixedHomePosition="false" GeoMove="false">
  <tt:Name>PTZNode</tt:Name>
  <tt:SupportedPTZSpaces>
    <tt:AbsoluteZoomPositionSpace>
      <tt:URI>http://www.onvif.org/ver10/tptz/ZoomSpaces/PositionGenericSpace</tt:URI>
      <tt:XRange><tt:Min>0.0</tt:Min><tt:Max>1.0</tt:Max></tt:XRange>
    </tt:AbsoluteZoomPositionSpace>
    <tt:RelativeZoomTranslationSpace>
      <tt:URI>http://www.onvif.org/ver10/tptz/ZoomSpaces/TranslationGenericSpace</tt:URI>
      <tt:XRange><tt:Min>-1.0</tt:Min><tt:Max>1.0</tt:Max></tt:XRange>
    </tt:RelativeZoomTranslationSpace>
    <tt:ContinuousZoomVelocitySpace>
      <tt:URI>http://www.onvif.org/ver10/tptz/ZoomSpaces/VelocityGenericSpace</tt:URI>
      <tt:XRange><tt:Min>-1.0</tt:Min><tt:Max>1.0</tt:Max></tt:XRange>
    </tt:ContinuousZoomVelocitySpace>
    <tt:ZoomSpeedSpace>
      <tt:URI>http://www.onvif.org/ver10/tptz/ZoomSpaces/ZoomGenericSpeedSpace</tt:URI>
      <tt:XRange><tt:Min>0.0</tt:Min><tt:Max>1.0</tt:Max></tt:XRange>
    </tt:ZoomSpeedSpace>
  </tt:SupportedPTZSpaces>
  <tt:MaximumNumberOfPresets>64</tt:MaximumNumberOfPresets>
  <tt:HomeSupported>true</tt:HomeSupported>
</tptz:PTZNode>
```

| 항목 | 값 범위 |
| --- | --- |
| 절대 위치 | 0(광각) ~ 1(망원) |
| 상대 이동 | -1 ~ 1 |
| 연속 속도 | -1(줌 아웃) ~ 1(줌 인) |
| 프리셋 | 최대 64개 |
| 연속 이동 기본 시간 | `DefaultPTZTimeout` `PT5S` (요청에 `Timeout`이 없을 때) |

### 8.2 이동

**ContinuousMove** (1초 동안 줌 인):

```xml
<tptz:ContinuousMove>
  <tptz:ProfileToken>Profile_1</tptz:ProfileToken>
  <tptz:Velocity><tt:Zoom x="0.5"/></tptz:Velocity>
  <tptz:Timeout>PT1S</tptz:Timeout>
</tptz:ContinuousMove>
```

**Stop**

```xml
<tptz:Stop>
  <tptz:ProfileToken>Profile_1</tptz:ProfileToken>
  <tptz:Zoom>true</tptz:Zoom>
</tptz:Stop>
```

**AbsoluteMove** (줌 위치 0.3):

```xml
<tptz:AbsoluteMove>
  <tptz:ProfileToken>Profile_1</tptz:ProfileToken>
  <tptz:Position><tt:Zoom x="0.3"/></tptz:Position>
</tptz:AbsoluteMove>
```

**GetStatus** 응답:

```xml
<tptz:PTZStatus>
  <tt:Position>
    <tt:Zoom x="0.3" space="http://www.onvif.org/ver10/tptz/ZoomSpaces/PositionGenericSpace"/>
  </tt:Position>
  <tt:MoveStatus><tt:Zoom>IDLE</tt:Zoom></tt:MoveStatus>
  <tt:UtcTime>2026-12-11T05:17:26Z</tt:UtcTime>
</tptz:PTZStatus>
```

`MoveStatus/Zoom`: `IDLE` / `MOVING`

### 8.3 프리셋

**SetPreset**

```xml
<tptz:SetPreset>
  <tptz:ProfileToken>Profile_1</tptz:ProfileToken>
  <tptz:PresetName>Gate</tptz:PresetName>
</tptz:SetPreset>
```

```xml
<tptz:SetPresetResponse><tptz:PresetToken>Preset_1</tptz:PresetToken></tptz:SetPresetResponse>
```

**GetPresets** 응답:

```xml
<tptz:GetPresetsResponse>
  <tptz:Preset token="Preset_1">
    <tt:Name>Gate</tt:Name>
    <tt:PTZPosition><tt:Zoom x="0.3"/></tt:PTZPosition>
  </tptz:Preset>
</tptz:GetPresetsResponse>
```

**GotoPreset** / **RemovePreset**

```xml
<tptz:GotoPreset>
  <tptz:ProfileToken>Profile_1</tptz:ProfileToken>
  <tptz:PresetToken>Preset_1</tptz:PresetToken>
</tptz:GotoPreset>
```

프리셋에 도착하면 `tns1:PTZController/PTZPresets/PresetReached` 이벤트가 나갑니다. `GotoHomePosition`은 `SetHomePosition`으로 정한 위치로 갑니다. `RelativeMove`는 지금 위치에서 `Translation`만큼(-1~1) 움직입니다.

## 9. Analytics 서비스 (모션·AI)

주소: `http://<IP>/onvif/analytics_service`, 접두어 `tan` = `http://www.onvif.org/ver20/analytics/wsdl`. 분석 설정 토큰은 `VideoAnalytics_0`입니다.

| 요청 | 권한 |
| --- | --- |
| `GetSupportedAnalyticsModules` / `GetAnalyticsModules` / `GetSupportedRules` / `GetRules` | User |
| `CreateAnalyticsModules` / `ModifyAnalyticsModules` / `DeleteAnalyticsModules` | Operator |
| `CreateRules` / `ModifyRules` / `DeleteRules` | Operator |

웹 화면의 모션 감지·AI 설정과 같은 설정입니다. ONVIF에서 바꾸면 웹에도 바로 보입니다.

### 9.1 분석 모듈

| 모듈 (Type) | 이름 | 내용 |
| --- | --- | --- |
| `tt:CellMotionEngine` | `MyCellMotionModule` | 셀 격자 모션 감지 |
| `tt:ObjectDetectionEngine` | `ObjectDetection` | NPU AI 객체 감지 |

**GetAnalyticsModules** 응답:

```xml
<tan:GetAnalyticsModulesResponse>
  <tan:AnalyticsModule Name="MyCellMotionModule" Type="tt:CellMotionEngine">
    <tt:Parameters>
      <tt:SimpleItem Name="Sensitivity" Value="70"/>
      <tt:ElementItem Name="Layout">
        <tt:CellLayout Columns="22" Rows="18">
          <tt:Transformation><tt:Translate x="-1.0" y="-1.0"/><tt:Scale x="0.090909" y="0.111111"/></tt:Transformation>
        </tt:CellLayout>
      </tt:ElementItem>
    </tt:Parameters>
  </tan:AnalyticsModule>
  <tan:AnalyticsModule Name="ObjectDetection" Type="tt:ObjectDetectionEngine">
    <tt:Parameters>
      <tt:SimpleItem Name="Enabled" Value="false"/>
      <tt:SimpleItem Name="Model" Value="OBJECTS"/>
      <tt:SimpleItem Name="FrameRate" Value="10"/>
      <tt:SimpleItem Name="NpuSpeed" Value="7"/>
      <tt:SimpleItem Name="MinObjectWidth" Value="100"/>
      <tt:SimpleItem Name="MinObjectHeight" Value="100"/>
      <tt:SimpleItem Name="MaxObjectWidth" Value="798"/>
      <tt:SimpleItem Name="MaxObjectHeight" Value="798"/>
      <tt:SimpleItem Name="Classes" Value="PERSON:50,CAR:50,MOTORCYCLE:50,BICYCLE:50,TRUCK:50,BUS:50"/>
    </tt:Parameters>
  </tan:AnalyticsModule>
</tan:GetAnalyticsModulesResponse>
```

**ModifyAnalyticsModules** (AI 켜기, 사람 신뢰도 60%):

```xml
<tan:ModifyAnalyticsModules>
  <tan:ConfigurationToken>VideoAnalytics_0</tan:ConfigurationToken>
  <tan:AnalyticsModule Name="ObjectDetection" Type="tt:ObjectDetectionEngine">
    <tt:Parameters>
      <tt:SimpleItem Name="Enabled" Value="true"/>
      <tt:SimpleItem Name="Model" Value="OBJECTS"/>
      <tt:SimpleItem Name="FrameRate" Value="10"/>
      <tt:SimpleItem Name="NpuSpeed" Value="7"/>
      <tt:SimpleItem Name="Classes" Value="PERSON:60,CAR:50"/>
    </tt:Parameters>
  </tan:AnalyticsModule>
</tan:ModifyAnalyticsModules>
```

`CellMotionEngine` 값:

| 항목 | 값 범위 | 기본값 |
| --- | --- | --- |
| `Sensitivity` | 0~100 (클수록 민감) | 70 |
| `Layout` | 22열×18행 고정 (바꿀 수 없음) | |

`ObjectDetectionEngine` 값:

| 항목 | 값 범위 | 기본값 |
| --- | --- | --- |
| `Enabled` | `true` / `false` | `false` |
| `Model` | `OBJECTS`(사람·차량) / `FACE`(얼굴) | `OBJECTS` |
| `FrameRate` | 5~15 (초당 분석 횟수) | 10 |
| `NpuSpeed` | 1~7 (NPU 속도 단계) | 7 |
| `MinObjectWidth`, `MinObjectHeight` | 픽셀, 32 ~ 영상 너비·높이의 절반 (이보다 작은 객체 무시). 기준은 센서 해상도(회전 90°면 너비·높이가 바뀜) | 1920×1080 기준 64를 해상도에 맞춰 환산 (MK-5535 100) |
| `MaxObjectWidth`, `MaxObjectHeight` | 픽셀, 32 ~ 영상 너비·높이의 절반 (이보다 큰 객체 무시) | 1920×1080 기준 512를 환산 (MK-5535 798) |
| `Classes` | `종류:신뢰도` 목록, 쉼표로 구분. 적은 종류만 켜짐. 종류: `PERSON` `CAR` `MOTORCYCLE` `BICYCLE` `TRUCK` `BUS` (`OBJECTS`) / `FACE` (`FACE`). 신뢰도 10~90 | 모두 50 |

`FrameRate`, `NpuSpeed`, 신뢰도, 객체 크기는 범위 밖이면 끝값으로 저장됩니다. 객체 크기를 `0`으로 보내면 기본값이 됩니다.

웹의 제외 영역(오검출이 나는 곳을 덮어 감지에서 빼는 영역)은 ONVIF 규칙으로 보이지 않습니다. 제외 영역에 걸린 객체는 메타데이터와 이벤트에도 나오지 않습니다.

### 9.2 규칙

| 규칙 (Type) | 내용 | 최대 |
| --- | --- | --- |
| `tt:CellMotionDetector` | 모션 감지 (`MyMotionDetectorRule`, 1개 고정) | 1 |
| `tt:FieldDetector` | AI 영역: 침입·나타남·사라짐·배회 | 영역 4개 (`LoiteringDetector` 포함) |
| `tt:LoiteringDetector` | AI 영역: 배회만 | |
| `tt:LineDetector` | AI 라인 통과 | 4 |

- AI 규칙의 모션 감지 연동(6.1절)은 ONVIF 규칙 파라미터에 없습니다. `ModifyRules`로 규칙을 바꿔도 **같은 이름의 규칙**이면 연동 설정이 그대로 남고, 새 이름의 규칙은 꺼진 상태로 만들어집니다.

**CreateRules** (AI 영역 "Gate": 사람·차 침입, 10초 배회):

```xml
<tan:CreateRules>
  <tan:ConfigurationToken>VideoAnalytics_0</tan:ConfigurationToken>
  <tan:Rule Name="Gate" Type="tt:FieldDetector">
    <tt:Parameters>
      <tt:SimpleItem Name="Enabled" Value="true"/>
      <tt:SimpleItem Name="ClassFilter" Value="PERSON,CAR"/>
      <tt:SimpleItem Name="Intrusion" Value="true"/>
      <tt:SimpleItem Name="Appearing" Value="false"/>
      <tt:SimpleItem Name="Disappearing" Value="false"/>
      <tt:SimpleItem Name="Loitering" Value="true"/>
      <tt:SimpleItem Name="LoiteringTime" Value="PT10S"/>
      <tt:ElementItem Name="Field">
        <tt:Polygon>
          <tt:Point x="-0.5" y="-0.5"/><tt:Point x="0.5" y="-0.5"/>
          <tt:Point x="0.5" y="0.5"/><tt:Point x="-0.5" y="0.5"/>
        </tt:Polygon>
      </tt:ElementItem>
    </tt:Parameters>
  </tan:Rule>
</tan:CreateRules>
```

**CreateRules** (AI 라인 "Door"):

```xml
<tan:CreateRules>
  <tan:ConfigurationToken>VideoAnalytics_0</tan:ConfigurationToken>
  <tan:Rule Name="Door" Type="tt:LineDetector">
    <tt:Parameters>
      <tt:SimpleItem Name="Enabled" Value="true"/>
      <tt:SimpleItem Name="ClassFilter" Value="PERSON"/>
      <tt:SimpleItem Name="Direction" Value="Any"/>
      <tt:ElementItem Name="Segments">
        <tt:Polyline><tt:Point x="-0.8" y="0"/><tt:Point x="0.8" y="0"/></tt:Polyline>
      </tt:ElementItem>
    </tt:Parameters>
  </tan:Rule>
</tan:CreateRules>
```

```xml
<tan:CreateRulesResponse/>
```

**DeleteRules**

```xml
<tan:DeleteRules>
  <tan:ConfigurationToken>VideoAnalytics_0</tan:ConfigurationToken>
  <tan:RuleName>Gate</tan:RuleName>
  <tan:RuleName>Door</tan:RuleName>
</tan:DeleteRules>
```

`tt:FieldDetector` 값:

| 항목 | 값 범위 | 기본값 |
| --- | --- | --- |
| `Name` (규칙 이름) | 1~32바이트. 영역·라인 모두에서 겹치면 안 됨. 이벤트의 `Rule` 값 | |
| `Enabled` | `true` / `false` | `false` |
| `ClassFilter` | 감지할 종류, 쉼표로 구분 (`PERSON,CAR`). 비우면 켜진 종류 전부 | 비움 |
| `Intrusion` | 영역 안에 있는 동안 `ObjectsInside` = `true` | `true` |
| `Appearing` | 영역에 들어오면 `ObjectAppearing` | `false` |
| `Disappearing` | 영역 안 객체가 사라지면 `ObjectsMissing` | `false` |
| `Loitering` | `LoiteringTime` 이상 머물면 `ObjectIsLoitering` | `false` |
| `LoiteringTime` | `PT5S`~`PT10M` | `PT30S` |
| `Field` | `tt:Polygon`, 꼭짓점 3~8개, 좌표 -1~1 (가운데 0,0, 위쪽 +) | |

`tt:LoiteringDetector`: `Enabled`, `ClassFilter`, `TimeThreshold`(`LoiteringTime`과 같음), `Field`.

`tt:LineDetector` 값:

| 항목 | 값 범위 |
| --- | --- |
| `Segments` | `tt:Polyline`, 점 2개 (A → B) |
| `Direction` | `Any`(양쪽) / `Entering`(A에서 B를 보고 오른쪽으로 넘어감) / `Exiting`(왼쪽으로 넘어감) |
| `ClassFilter`, `Enabled` | `FieldDetector`와 같음 |

`tt:CellMotionDetector` 값 (`ModifyRules`로 바꿈):

| 항목 | 값 범위 | 기본값 |
| --- | --- | --- |
| `MinCount` | 1 이상 (알람에 필요한 최소 움직인 칸 수) | 5 |
| `AlarmOnDelay` | ms (움직임이 이만큼 이어지면 알람) | 100 |
| `AlarmOffDelay` | ms (움직임이 멈추고 이만큼 지나면 해제) | 3000 |
| `ActiveCells` | 감지할 칸. 22×18 비트맵(왼쪽 위부터 한 줄씩, 1=감지)을 PackBits로 압축한 base64 (ONVIF CellMotion 방식). 만드는 방법은 [HTTP API 6.5절](../api/#65-ai모션) | 모든 칸 (`0P8A8A==`) |

영역·라인이 최대 개수를 넘으면 `ter:TooManyRules` Fault가 옵니다.

### 9.3 메타데이터 스트림

`Profile_1`의 RTSP 메타데이터 트랙(`application/vnd.onvif.metadata`)에 AI 객체 위치가 분석 프레임마다 들어갑니다.

```xml
<tt:MetadataStream xmlns:tt="http://www.onvif.org/ver10/schema">
  <tt:VideoAnalytics>
    <tt:Frame UtcTime="2026-12-11T05:20:03.400Z" Source="VideoSourceConfig_0">
      <tt:Object ObjectId="17">
        <tt:Appearance>
          <tt:Shape>
            <tt:BoundingBox left="-0.42" top="0.31" right="-0.18" bottom="-0.35"/>
            <tt:CenterOfGravity x="-0.30" y="-0.02"/>
          </tt:Shape>
          <tt:Class><tt:Type Likelihood="0.87">Human</tt:Type></tt:Class>
          <tt:ImageRef>http://192.168.0.100/snapshot/object/1796810746301.jpg</tt:ImageRef>
        </tt:Appearance>
      </tt:Object>
      <tt:Object ObjectId="21">
        <tt:Appearance>
          <tt:Shape>
            <tt:BoundingBox left="0.10" top="-0.05" right="0.62" bottom="-0.55"/>
            <tt:CenterOfGravity x="0.36" y="-0.30"/>
          </tt:Shape>
          <tt:Class><tt:Type Likelihood="0.74">Vehicle</tt:Type></tt:Class>
          <tt:VehicleInfo><tt:Type Likelihood="0.74">Car</tt:Type></tt:VehicleInfo>
        </tt:Appearance>
      </tt:Object>
    </tt:Frame>
  </tt:VideoAnalytics>
</tt:MetadataStream>
```

| 항목 | 내용 |
| --- | --- |
| `ObjectId` | 추적 번호. 같은 객체는 화면에 있는 동안 같은 번호. 잠깐(2초 안) 가려졌다 다시 나와도 같은 번호. 두 프레임 연속 감지된 객체부터 나옴 |
| `BoundingBox` | 좌표 -1~1, 위쪽이 + (`top` > `bottom`) |
| `Likelihood` | 신뢰도 0~1 |
| `ImageRef` | 객체 스냅샷(가장 잘 보인 장면) 주소. 객체 스냅샷이 켜져 있고 이미지가 만들어진 뒤에만 붙음. 객체가 이미 사라진 뒤에 정해지면 `ImageRef`만 가진 `tt:Object`로 한 번 옴 |

AI 종류와 ONVIF 분류:

| AI 종류 | `Class/Type` | `VehicleInfo/Type` |
| --- | --- | --- |
| `PERSON` | `Human` | |
| `FACE` | `HumanFace` | |
| `CAR` | `Vehicle` | `Car` |
| `TRUCK` | `Vehicle` | `Truck` |
| `BUS` | `Vehicle` | `Bus` |
| `MOTORCYCLE` | `Vehicle` | `Motorcycle` |
| `BICYCLE` | `Bicycle` | |

메타데이터 설정(3.9절)의 `Events`에 넣은 이벤트도 같은 트랙에 `tt:Event`로 들어갑니다.

## 10. 연동 확인

| 도구 | 용도 |
| --- | --- |
| ONVIF Device Manager | 검색, 영상, 설정을 화면으로 확인 |
| ONVIF Device Test Tool | 적합성 시험 (ONVIF 회원사) |
| Wireshark | SOAP·RTSP 패킷 확인 (`http`, `rtsp` 필터) |

연동이 안 될 때 확인할 것:

| 증상 | 확인 |
| --- | --- |
| 검색이 안 됨 | 같은 네트워크(같은 서브넷)인지, `DiscoveryMode`, PC 방화벽의 UDP 3702 |
| 모든 요청이 `NotAuthorized` | 카메라와 PC 시계 차이 (시각 오차 허용을 켠 경우), 비밀번호, 로그인 잠금 |
| `404`만 옴 | 웹에서 ONVIF가 꺼져 있음 (**설정 → 네트워크 → 서비스 → ONVIF**) |
| 영상이 안 나옴 | RTSP 포트(554)가 막혔는지, 웹의 RTSP 전송 방식(UDP·TCP·HTTP)이 꺼져 있는지 |
| 이벤트가 안 옴 | 구독이 만료되었는지(`TerminationTime`), 구독 수 초과. Basic Notification이면 수신 서버가 응답하는지(6.3절) |

## 개정 이력

| 버전 | 날짜 | 내용 |
| --- | --- | --- |
| v1.00 | 2026.12.11 | 최초 작성 |
| v1.01 | 2026.12.12 | 펌웨어 v0.5.0 반영: 회전 90°, 객체 크기 픽셀 단위, 메타데이터·이벤트 `ImageRef`, 제외 영역 안내, 화질·모션 기본값 |
| v1.02 | 2026.12.15 | 펌웨어 v0.7.0 반영: HTTP Digest·RTSP realm `mkin`, 응답 `Server` 헤더 `mkin`, 프라이버시 마스크 최대 4개, MK-2525·MK-3590 60fps |
| v1.03 | 2026.12.17 | 펌웨어 v0.8.0 반영: 비명 감지 이벤트 `tns1:RuleEngine/AudioDetector/Class`, AI 규칙의 모션 감지 연동(ONVIF 규칙 밖 설정, 규칙을 바꿔도 유지) |
| v1.04 | 2026.12.17 | 펌웨어 v0.9.0 반영: `GetDeviceInformation`의 `Model`(제품 모델명)·`HardwareId`(하드웨어 모델명)·`FirmwareVersion`(앞 `v` 없음), hardware·name scope, 추가한 프로파일의 RTSP 주소 |
| v1.05 | 2026.12.17 | 펌웨어 v0.9.1 반영: 시스템 주파수 50Hz일 때 영상 소스·인코더 프레임레이트(25/50), 인증 실패 감사기록 |
| v1.06 | 2026.12.18 | 개정 이력을 문서 끝으로 옮김 |
| v1.07 | 2026.12.18 | 대상 표기를 'MK 시리즈 IP 카메라'로 통합, 모델명은 모델 구분이 필요한 곳(모델별 사양·기본값·예시)에만 남김 |
| v1.08 | 2026.12.19 | 출시 예정 모델 MK-2625 60fps 표기, MK-2625·MK-5655 스트림 2·3 해상도 |
| v1.09 | 2026.12.19 | 영상 인코더 값 범위를 펌웨어에 맞춤: 모든 스트림 H264·H265·JPEG, 비트레이트 64~16384, 해상도 전체 목록, 인코더 용량·JPEG 1개 제한 |
| v1.10 | 2026.12.22 | 펌웨어 v0.9.7 이후(c4040f1) 반영: 제품명 `MK-E-CAM_V100`(`Model`, hardware scope), `ColorSaturation`은 영상에 쓰지 않음, 코덱을 바꿀 때 `Profile` 기본값, 자격 증명 없는 첫 Digest 요청은 감사기록에 남기지 않음, `MaxGain` 기본값 255 |
| v1.11 | 2026.12.22 | 펌웨어 버전 예를 v0.9.8로 바꿈. MQTT QoS 2, CA 인증서를 비웠을 때의 동작 |
| v1.12 | 2026.12.23 | 펌웨어 v0.9.8-aa9c657 반영: `GetDeviceInformation`의 `Model`은 하드웨어 모델명(hardware scope는 제품 모델명 그대로), `IrCutFilter` `AUTO`에 주야간 스케줄 포함, MK-8515 인코더 용량 |
| v1.13 | 2026.12.27 | 펌웨어 v0.9.8-5eae135 반영: Basic Notification 수신 서버가 응답하지 않을 때의 동작(6.3) |
