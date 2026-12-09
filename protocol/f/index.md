---
title: F 프로토콜 (MI-IP 장치 검색)
description: MI-IP 시리즈(icm 펌웨어) 카메라의 UDP 장치 검색·IP 설정 프로토콜 명세. 검색 툴 개발용
---

# F 프로토콜 (MI-IP 장치 검색)

{::options toc_levels="2..3" /}

> 이 문서는 **MI-IP 시리즈 카메라(icm 펌웨어)** 가 처리하는 장치 검색 프로토콜(이 문서에서는 **F 프로토콜**)을 설명합니다. PC용 검색 툴을 새로 만들 때 필요한 패킷 형식, 처리 순서, 결과 코드를 다룹니다.
>
> 기준 소스는 icm `app/netsvr/broadcast.c`(`response_ip`), `app/net/net_protocol.h`입니다. MK 시리즈(mkin_cam 펌웨어)는 이 프로토콜을 지원하지 않습니다. MK 시리즈는 [M 프로토콜](../m/)을 쓰십시오.

## 목차
{: .no_toc}

* 목차
{:toc}

## 1. 개요

| 항목 | 내용 |
| --- | --- |
| 전송 | UDP, IPv4, **평문** (암호화 없음) |
| 요청 받는 포트 | 카메라 UDP **9010** (웹 설정의 검색 포트. 바꿀 수 있음) |
| 응답 포트 | 카메라가 `255.255.255.255`:**검색 포트 + 1** (기본 **9011**)로 **항상 브로드캐스트** |
| 바이트 순서 | 헤더와 정수 필드는 빅엔디언. 예외: QC·MACSET 응답 본문(4.3절) |
| 최대 크기 | 카메라 수신 버퍼 1024바이트 |
| 동작 조건 | 카메라 설정의 UDP 포트 사용(`use_udpport`)이 켜져 있어야 검색 소켓이 열림 |

요청 종류는 다섯 가지입니다.

| 요청 ID | 이름 | 하는 일 | 인증 |
| --- | --- | --- | --- |
| `0x00001088` | REQUEST_IP_NEW | 장치 검색 | 선택 (결과에 로그인 여부 표시) |
| `0x00001001` | REQUEST_IP | 장치 검색 (예전 형식) | 선택. OEM 기능 `FProtocol`이 켜진 카메라만 응답 |
| `0x00001002` | SETTING_IP | IP·포트 변경 | 필요 |
| `0x00003001` | QC_SETTING | 시간 설정, 공장 초기화, 재부팅 | **없음** |
| `0x00003002` | REQ_MACSET | MAC 주소 변경 후 재부팅 | **없음** (SAMBO OEM 빌드만 계정 확인) |

응답 ID는 요청 ID에 `0xA0000000`을 OR한 값입니다(예: `0x00001088` → `0xA0001088`).

> ⚠️ 평문 프로토콜입니다. SETTING_IP의 아이디·비밀번호가 그대로 네트워크에 실리고, QC_SETTING·REQ_MACSET은 MAC 주소만 알면 누구나 보낼 수 있습니다. 툴은 같은 현장 LAN 안에서만 쓰도록 하십시오.

## 2. 통신 방식

```
PC 툴                                     카메라
  │  UDP → 255.255.255.255:9010 (요청)      │
  │ ─────────────────────────────────────▶ │
  │                                        │
  │  UDP ← 255.255.255.255:9011 (응답)      │
  │ ◀───────────────────────────────────── │
```

- 카메라는 요청을 보낸 주소·포트와 상관없이 응답을 **9011 포트로 브로드캐스트**합니다. 툴은 UDP **9011**에 바인드해야 응답을 받습니다(`SO_REUSEADDR`, `SO_BROADCAST`).
- 서브넷이 다른 카메라도 브로드캐스트 요청을 받으면 응답하므로, 주소가 맞지 않는 카메라도 찾아서 IP를 바꿀 수 있습니다.
- 요청과 응답을 짝짓는 번호가 없습니다. 같은 LAN에서 다른 툴이 검색하면 그 응답도 9011로 들어옵니다. 응답 ID와 MAC 주소로 구분하십시오. 검색 응답은 요청 헤더의 `err`·`len` 값을 그대로 돌려주므로, 이 칸에 툴이 정한 값을 넣어 자기 요청의 응답인지 구분할 수 있습니다(4.1절).
- PC에 네트워크 카드가 여러 개면 카드마다 소켓을 만들어 보내십시오. `255.255.255.255`는 OS가 고른 카드 한 곳으로만 나갈 수 있습니다.
- 카메라의 검색 포트를 바꿨다면(예: 9020) 요청은 그 포트로, 응답은 그 포트 + 1(9021)에서 받습니다.

## 3. 공통 헤더

모든 요청과 응답은 12바이트 헤더로 시작합니다.

| 위치 | 길이 | 형식 | 이름 | 내용 |
| --- | --- | --- | --- | --- |
| 0 | 4 | u32 BE | `id` | 요청 ID (1절 표) / 응답 ID (`0xA0000000 \| 요청 ID`) |
| 4 | 4 | u32 BE | `err` | 요청: 툴이 정한 값. 검색 응답은 이 값을 그대로 돌려줌. 다른 응답은 0 |
| 8 | 4 | u32 BE | `len` | 요청: 툴이 정한 값(카메라는 검사하지 않음). 응답 값은 요청마다 다름(4절) |

문자열 필드는 길이가 고정된 바이트 배열입니다. 보낼 때는 ASCII로 쓰고 나머지를 0으로 채우십시오. 받을 때는 첫 `0x00`까지만 읽으십시오(그 뒤에는 쓰레기 값이 있을 수 있음).

IP 주소 필드는 4바이트이며 `192.168.0.10` → `C0 A8 00 0A` 순서입니다.

## 4. 요청과 응답

### 4.1 장치 검색 (REQUEST_IP_NEW 0x1088 / REQUEST_IP 0x1001)

**요청** (총 76바이트)

| 위치 | 길이 | 형식 | 내용 |
| --- | --- | --- | --- |
| 0 | 12 | 헤더 | `id` = `0x00001088` |
| 12 | 32 | 문자열 | 사용자 아이디 (없으면 모두 0) |
| 44 | 32 | 문자열 | 비밀번호 (없으면 모두 0) |

- 아이디·비밀번호는 넣지 않아도 됩니다. 넣으면 응답의 로그인 결과(위치 112)가 채워집니다. 툴이 SETTING_IP를 보낼 수 있는 계정인지 미리 확인할 때 씁니다.
- `0x00001001`(REQUEST_IP)은 형식이 같고 응답도 같습니다. 다만 카메라 OEM 설정에서 `FProtocol` 기능이 켜진 경우에만 응답합니다(UNIMO OEM 빌드는 기본 켜짐, 그 밖에는 기본 꺼짐). 새 툴은 **0x1088**을 쓰십시오.

**응답** (`id` = `0xA0001088`, 총 114바이트)

| 위치 | 길이 | 형식 | 내용 |
| --- | --- | --- | --- |
| 0 | 12 | 헤더 | `err`, `len`: 요청 값 그대로 |
| 12 | 1 | u8 | 장치 종류. 카메라는 `2` (0 E-DVR, 1 Streamer, 2 IP Module, 3 PC-DVR, 4 Hybrid DVR, 5 SMS, 6 NVR, 7 기타) |
| 13 | 1 | u8 | 채널 수 (`1` 고정) |
| 14 | 32 | 문자열 | 모델 이름 (예: `MI-IP5535`) |
| 46 | 1 | u8 | 주소 방식: `1` 고정 IP, `2` DHCP (`0` 없음, `3` 모뎀) |
| 47 | 32 | 문자열 | MAC 주소, **콜론 없는 소문자 12자리** (예: `001122aabbcc`) |
| 79 | 4 | IP | IP 주소 (설정값) |
| 83 | 4 | IP | 서브넷 마스크 |
| 87 | 4 | IP | 게이트웨이 |
| 91 | 4 | u32 BE | 웹 포트. **비트 16(`0x10000`)이 켜져 있으면** HTTP를 끄고 HTTPS만 쓰는 상태이며, 아래 16비트가 HTTPS 포트 |
| 95 | 4 | u32 BE | 기본(TCP) 포트. 예전 전용 프로토콜 포트 |
| 99 | 3 | u8×3 | 펌웨어 버전 (REL, MAJ, MIN). 예: `0A 01 0D` → v10.01.13 |
| 102 | 3 | u8×3 | 하드웨어 버전 (`01 00 00` 고정) |
| 105 | 1 | u8 | `0xFB` (고정 표시값) |
| 106 | 1 | u8 | 프로토콜 버전 `0x02` |
| 107 | 1 | u8 | OEM 코드 (`0x68` SAMBO 빌드, 그 밖에는 `0x00`) |
| 108 | 4 | u32 BE | 가동 시간(초) |
| 112 | 1 | u8 | 로그인 결과: `1` 요청의 계정이 설정 권한이 있고 비밀번호가 맞음, `0` 아님 |
| 113 | 1 | u8 | 녹화 중이면 `1` (SD 카드 녹화 동작 여부) |

- 웹 주소는 `0x10000` 비트를 보고 `https://<IP>:<포트>` 또는 `http://<IP>:<포트>`로 만듭니다.
- Wi-Fi 모델(SUPPORT_WIFI 빌드)은 같은 형식의 응답을 하나 더 보냅니다. 두 번째 응답은 MAC·IP가 `wlan0` 값이고, 위치 113(녹화) 바이트가 없어 113바이트입니다.
- 로그인 결과가 0이라도 응답은 옵니다. 공장 계정과 마스터 계정은 항상 `1`입니다.

### 4.2 IP 설정 (SETTING_IP 0x1002)

**요청** (총 129바이트)

| 위치 | 길이 | 형식 | 내용 |
| --- | --- | --- | --- |
| 0 | 12 | 헤더 | `id` = `0x00001002` |
| 12 | 32 | 문자열 | 사용자 아이디 (설정 권한 필요) |
| 44 | 32 | 문자열 | 비밀번호 |
| 76 | 1 | u8 | 주소 방식: `1` 고정 IP, `2` DHCP |
| 77 | 32 | 문자열 | 대상 MAC 주소, **콜론 있는 형식** `AA:BB:CC:DD:EE:FF` (대소문자 무관) |
| 109 | 4 | IP | IP 주소 (DHCP면 무시) |
| 113 | 4 | IP | 서브넷 마스크 (DHCP면 무시) |
| 117 | 4 | IP | 게이트웨이 (DHCP면 무시) |
| 121 | 4 | u32 BE | 웹(HTTP) 포트 |
| 125 | 4 | u32 BE | 기본(TCP) 포트 |

> ⚠️ 검색 응답의 MAC은 `001122aabbcc` 형식이지만, SETTING_IP·QC_SETTING·REQ_MACSET의 MAC은 `00:11:22:AA:BB:CC` 형식으로 보내야 합니다. 형식이 다르면 카메라는 다른 장치로 보고 **응답하지 않습니다**.

- 포트를 바꾸지 않으려면 검색 응답의 값(위치 91, 95)을 그대로 넣으십시오. 0을 넣으면 거부됩니다(결과 5, 6). 웹 포트는 HTTP 포트 사용이 켜진 카메라에서만 반영됩니다.
- ADTCAPS OEM 빌드는 포트 두 칸(위치 121~128)을 읽지 않습니다.
- 바뀐 값이 있거나 DHCP를 고르면 카메라는 네트워크를 다시 설정하고 저장한 뒤 응답합니다. 포트가 바뀌면 네트워크 서버를 다시 시작합니다. 재부팅은 하지 않습니다.

**응답** (`id` = `0xA0001002`, `err` = 0, `len` = 45, 총 45바이트)

| 위치 | 길이 | 형식 | 내용 |
| --- | --- | --- | --- |
| 12 | 32 | 문자열 | 카메라 MAC (`AA:BB:CC:DD:EE:FF`) |
| 44 | 1 | u8 | 결과 코드 |

| 결과 코드 | 뜻 |
| --- | --- |
| `0x01` | 성공 |
| `0x00` | 인증 실패(사용자 없음, 설정 권한 없음, 비밀번호 틀림), 주소 방식 0, 적용 실패 |
| `0x02` | IP 주소가 잘못됨 (0.0.0.0 포함) |
| `0x03` | 게이트웨이가 잘못됨 |
| `0x04` | 서브넷 마스크가 잘못됨 |
| `0x05` | 기본 포트가 0 |
| `0x06` | 웹 포트가 0 |

응답은 새 주소를 적용한 뒤 브로드캐스트로 나가므로 PC와 서브넷이 달라져도 받을 수 있습니다. 바뀐 설정은 다시 검색해서 확인하십시오.

### 4.3 QC 설정 (QC_SETTING 0x3001)

생산·품질 검사용 명령입니다. 시간 설정, 공장 초기화, 재부팅을 합니다. **계정 확인을 하지 않습니다.**

**요청**

| 위치 | 길이 | 형식 | 내용 |
| --- | --- | --- | --- |
| 0 | 12 | 헤더 | `id` = `0x00003001` |
| 12 | 2 | u16 BE | 명령 문자열 길이 N (1~1024) |
| 14 | N | 문자열 | 명령 문자열 (끝에 0 없음) |

명령 문자열은 INI 형식을 한 줄로 쓰고 줄바꿈 대신 쉼표(`,`)를 씁니다.

```
[QC_ACTION],MAC=00:11:22:AA:BB:CC,SET_DATE=20261209,SET_TIME=153000,REBOOT=TRUE
```

| 키 | 값 | 내용 |
| --- | --- | --- |
| `MAC` | `AA:BB:CC:DD:EE:FF` | **필수.** 대상 카메라 MAC (대소문자 무관). 다르면 응답하지 않음 |
| `SET_DATE`, `SET_TIME` | `YYYYMMDD`, `HHMMSS` | 시계 설정. 둘 다 있어야 함. 범위를 벗어나면 실패 |
| `DEFAULT_EX_NET` | `TRUE` | 네트워크 설정을 남기고 공장 초기화 후 재부팅 |
| `DEFAULT` | `TRUE` | 전체 공장 초기화 후 재부팅 |
| `REBOOT` | `TRUE` | 재부팅 |
| `FORMAT` | — | 읽기만 하고 아무 동작도 하지 않음 |

- 시계 설정을 먼저 하고, 그다음 `DEFAULT_EX_NET` → `DEFAULT` → `REBOOT` 순으로 **하나만** 합니다.
- 공장 초기화·재부팅은 응답을 보낸 뒤 약 1초 뒤에 합니다.
- OEM 도구를 쓰지 않는 예전 빌드는 `[QC_SET_MODEL]` 구역(모델 정보 기록)도 받습니다. 현재 빌드에서는 쓰지 마십시오.

**응답** (`id` = `0xA0003001`, `err` = 0, `len` = 18 + MAC 길이)

| 위치 | 길이 | 형식 | 내용 |
| --- | --- | --- | --- |
| 12 | 4 | u32 **LE** | 결과: `1` 성공, `0` 실패(길이 오류, 형식 오류, `[QC_ACTION]` 없음, 날짜·시간 오류) |
| 16 | 2 | u16 **LE** | MAC 문자열 길이 M (보통 17) |
| 18 | M | 문자열 | 카메라 MAC (`AA:BB:CC:DD:EE:FF`, 끝에 0 없음) |

> ⚠️ 이 응답 본문의 정수는 카메라 CPU 순서(**리틀엔디언**)로 들어 있습니다. 헤더는 빅엔디언입니다.

### 4.4 MAC 주소 변경 (REQ_MACSET 0x3002)

생산 공정에서 MAC 주소를 기록하는 명령입니다. 형식은 QC_SETTING과 같고 명령 문자열만 다릅니다.

```
[MACSET],MAC=00:11:22:AA:BB:CC,NEWMAC=00:11:22:AA:BB:CD
```

| 키 | 내용 |
| --- | --- |
| `MAC` | 현재 MAC (`AA:BB:CC:DD:EE:FF`). 다르면 응답하지 않음 |
| `NEWMAC` | 새 MAC (`AA:BB:CC:DD:EE:FF`). 현재 MAC과 같으면 응답하지 않음 |

- SAMBO OEM 빌드는 `[ACCOUNT],USERID=<아이디>,PASSWORD=<비밀번호>` 구역이 앞에 있어야 하며, 계정이 틀리면 결과 0으로 응답합니다.
- 응답 형식은 4.3절과 같습니다(`id` = `0xA0003002`). 성공하면 응답 뒤 재부팅하고, 재부팅 후 새 MAC으로 동작합니다.

## 5. 검색 툴 구현 순서

1. UDP 소켓을 만들고 `SO_REUSEADDR`, `SO_BROADCAST`를 켠 뒤 **9011** 포트에 바인드합니다.
2. REQUEST_IP_NEW(76바이트)를 `255.255.255.255:9010`(또는 카드별 브로드캐스트 주소)으로 보냅니다. `err`에 이번 검색의 번호를 넣어 둡니다.
3. 2초 정도 응답을 모읍니다. 응답 ID가 `0xA0001088`이고 `err`가 보낸 값과 같은 것만 받습니다. **MAC으로 중복을 없앱니다**(카드가 여러 개면 같은 응답이 여러 번 올 수 있음).
4. 목록에 모델, MAC, IP/마스크/게이트웨이, 주소 방식, 웹 주소, 펌웨어 버전, 가동 시간을 표시합니다.
5. IP를 바꿀 때는 검색 응답의 MAC(`001122aabbcc`)을 `00:11:22:AA:BB:CC`로 바꿔 SETTING_IP를 보내고, 9011에서 `0xA0001002` 응답 중 MAC이 같은 것을 기다립니다(3초 정도). 응답이 없으면 MAC 형식이나 대상을 확인하십시오.
6. 결과 코드를 4.2절 표의 문구로 보여 주고, 다시 검색해서 바뀐 값을 확인합니다.

## 6. 예제 (Python)

검색과 IP 변경 예제입니다. 표준 라이브러리만 씁니다.

```python
#!/usr/bin/env python3
import socket, struct, time, random

SEARCH_PORT = 9010
REPLY_PORT = SEARCH_PORT + 1
REQUEST_IP_NEW, SETTING_IP = 0x00001088, 0x00001002
REPLY = 0xA0000000


def cstr(b):
    return b.split(b"\0", 1)[0].decode("ascii", "replace")


def fixed(s, n=32):
    return s.encode("ascii")[:n].ljust(n, b"\0")


def open_socket():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
    s.bind(("", REPLY_PORT))
    return s


def parse_search_reply(d):
    if len(d) < 113:
        return None
    web = struct.unpack(">I", d[91:95])[0]
    https = bool(web & 0x10000)
    return {
        "model": cstr(d[14:46]),
        "dhcp": d[46] == 2,
        "mac": cstr(d[47:79]),                       # 001122aabbcc
        "ip": socket.inet_ntoa(d[79:83]),
        "netmask": socket.inet_ntoa(d[83:87]),
        "gateway": socket.inet_ntoa(d[87:91]),
        "web_port": web & 0xFFFF,
        "https": https,
        "base_port": struct.unpack(">I", d[95:99])[0],
        "firmware": "v%d.%02d.%02d" % tuple(d[99:102]),
        "uptime": struct.unpack(">I", d[108:112])[0],
        "login_ok": d[112] == 1,
        "recording": len(d) > 113 and d[113] == 1,
    }


def search(user="", password="", wait=2.0, to="255.255.255.255"):
    s = open_socket()
    tag = random.getrandbits(31)
    req = struct.pack(">III", REQUEST_IP_NEW, tag, 0) + fixed(user) + fixed(password)
    s.sendto(req, (to, SEARCH_PORT))
    found, end = {}, time.time() + wait
    while time.time() < end:
        s.settimeout(max(0.01, end - time.time()))
        try:
            d, _ = s.recvfrom(2048)
        except socket.timeout:
            break
        if len(d) < 12:
            continue
        rid, err, _ = struct.unpack(">III", d[:12])
        if rid != (REPLY | REQUEST_IP_NEW) or err != tag:
            continue
        dev = parse_search_reply(d)
        if dev:
            found[dev["mac"]] = dev
    s.close()
    return list(found.values())


def colon_mac(mac12):
    return ":".join(mac12[i:i + 2] for i in range(0, 12, 2)).upper()


def set_ip(dev, user, password, ip=None, netmask=None, gateway=None, dhcp=False, wait=3.0):
    """dev: search() 결과 하나. 반환: 결과 코드(1 성공) 또는 None(응답 없음)"""
    mac = colon_mac(dev["mac"])
    body = fixed(user) + fixed(password) + bytes([2 if dhcp else 1]) + fixed(mac)
    for a in (ip or dev["ip"], netmask or dev["netmask"], gateway or dev["gateway"]):
        body += socket.inet_aton(a)
    body += struct.pack(">II", dev["web_port"], dev["base_port"])
    s = open_socket()
    s.sendto(struct.pack(">III", SETTING_IP, 0, 12 + len(body)) + body, ("255.255.255.255", SEARCH_PORT))
    end = time.time() + wait
    try:
        while time.time() < end:
            s.settimeout(max(0.01, end - time.time()))
            try:
                d, _ = s.recvfrom(2048)
            except socket.timeout:
                return None
            if len(d) >= 45 and struct.unpack(">I", d[:4])[0] == (REPLY | SETTING_IP) \
                    and cstr(d[12:44]).upper() == mac:
                return d[44]
    finally:
        s.close()
    return None


if __name__ == "__main__":
    for d in search():
        print(d["mac"], d["ip"], d["netmask"], d["gateway"], "DHCP" if d["dhcp"] else "static",
              d["model"], d["firmware"], ("https" if d["https"] else "http") + ":%d" % d["web_port"])
```

> 💡 HTTPS 전용 카메라는 웹 포트 칸에 `0x10000`이 더해져 있습니다. SETTING_IP에 그대로 보내면 안 되므로 위 예제처럼 아래 16비트만 보내십시오.

## 7. 문제 해결

| 증상 | 확인할 내용 |
| --- | --- |
| 응답이 하나도 없음 | 툴이 9011에 바인드했는지, PC 방화벽이 UDP 9011 수신을 막지 않는지, 카메라 검색 포트가 9010인지, 카메라의 UDP 포트 사용이 켜져 있는지 |
| 다른 PC의 툴 응답까지 보임 | 응답이 브로드캐스트라서 정상. `err` 값과 응답 ID로 거르기 |
| SETTING_IP 응답이 없음 | MAC을 `AA:BB:CC:DD:EE:FF` 형식으로 보냈는지 (검색 응답의 12자리 형식이면 무시됨) |
| 결과 `0x00` | 계정의 설정 권한, 비밀번호, 주소 방식(1 또는 2) |
| 카드가 여러 개인 PC에서 일부 카메라만 보임 | 카드별 브로드캐스트 주소로 따로 보내기 |
| `0x1001`에 응답 없음 | 그 카메라는 `FProtocol` 기능이 꺼져 있음. `0x1088` 사용 |
