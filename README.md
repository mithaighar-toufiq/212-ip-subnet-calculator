# 212 IP Subnet Calculator

Project 212 - Cybersecurity (Boss 280 plan, cybersecurity item 12)

Built by MITHAIGHAR TOUFIQ

## What it does

- IPv4 subnet math for any address and prefix: network, broadcast, first and last usable host, total addresses, usable hosts, wildcard mask, legacy class and address type (private, public, loopback, link-local, multicast, documentation and other special ranges).
- CIDR and netmask convert into each other both ways, with validation that mask bits are contiguous.
- Binary view of the IP, mask and network so the network and host split is visible.
- Subnet splitting: choose a new prefix or a wanted subnet count and get the list of child subnets with host ranges (first 64 shown).
- IPv6 basics: validates and expands an address, and classifies loopback, link-local, unique local, multicast, documentation and global unicast ranges.
- Edge cases handled plainly: /31 point-to-point links count both addresses as usable, /32 is a single host, leading-zero octets are rejected with the reason.

Known-answer check used in testing: 192.168.1.10/24 gives network 192.168.1.0, broadcast 192.168.1.255, hosts 192.168.1.1 to 192.168.1.254, 254 usable hosts, netmask 255.255.255.0.

## Safety and scope

- For your own network, your own system and learning only. Never test other people's systems without written permission.
- This is address math only. It does not scan, ping or contact any network or device.

## How to run

Open `index.html` in a browser. It works offline from `file://` with no external assets.

## Files

- `index.html` - page structure
- `style.css` - styling
- `script.js` - IPv4 and IPv6 logic, splitting and validation
