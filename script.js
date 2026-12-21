'use strict';
function $(id) { return document.getElementById(id); }

function parseIpv4(str) {
  var text = String(str || '').trim();
  var parts = text.split('.');
  if (parts.length !== 4) throw new Error('Invalid IPv4 address: it needs four parts separated by dots, like 192.168.1.10.');
  var nums = parts.map(function (part) {
    if (!/^\d{1,3}$/.test(part)) throw new Error('Invalid IPv4 address: "' + part + '" is not a number from 0 to 255.');
    if (part.length > 1 && part[0] === '0') throw new Error('Invalid IPv4 address: "' + part + '" has a leading zero, which some systems read as octal. Remove it.');
    var n = Number(part);
    if (n > 255) throw new Error('Invalid IPv4 address: ' + n + ' is over 255.');
    return n;
  });
  return nums;
}
function ipToInt(nums) {
  return ((nums[0] * 256 + nums[1]) * 256 + nums[2]) * 256 + nums[3];
}
function intToIp(n) {
  return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256,
          Math.floor(n / 256) % 256, n % 256].join('.');
}
function prefixToMaskInt(prefix) {
  if (prefix === 0) return 0;
  return (4294967295 << (32 - prefix)) >>> 0;
}
function maskToPrefix(maskNums) {
  var mask = ipToInt(maskNums);
  var prefix = 0;
  var seenZero = false;
  for (var i = 31; i >= 0; i--) {
    var bit = Math.floor(mask / Math.pow(2, i)) % 2;
    if (bit === 1) {
      if (seenZero) throw new Error('Invalid netmask: mask bits must be all 1s first, then all 0s, like 255.255.255.0.');
      prefix++;
    } else {
      seenZero = true;
    }
  }
  return prefix;
}
function binaryOf(nums) {
  return nums.map(function (n) { return n.toString(2).padStart(8, '0'); }).join('.');
}
function classify(nums) {
  var a = nums[0], b = nums[1];
  if (a === 10) return 'Private (10.0.0.0/8)';
  if (a === 172 && b >= 16 && b <= 31) return 'Private (172.16.0.0/12)';
  if (a === 192 && b === 168) return 'Private (192.168.0.0/16)';
  if (a === 127) return 'Loopback (this device itself)';
  if (a === 169 && b === 254) return 'Link-local (no DHCP answer, self-assigned)';
  if (a >= 224 && a <= 239) return 'Multicast';
  if (a === 0) return 'Reserved (this network)';
  if (a >= 240) return 'Reserved';
  if (a === 192 && b === 0 && nums[2] === 2) return 'Documentation example range (TEST-NET-1)';
  if (a === 198 && b === 51 && nums[2] === 100) return 'Documentation example range (TEST-NET-2)';
  if (a === 203 && b === 0 && nums[2] === 113) return 'Documentation example range (TEST-NET-3)';
  if (a === 100 && b >= 64 && b <= 127) return 'Shared carrier-grade NAT space (100.64.0.0/10)';
  return 'Public';
}
function ipClass(nums) {
  var a = nums[0];
  if (a < 128) return 'A';
  if (a < 192) return 'B';
  if (a < 224) return 'C';
  if (a < 240) return 'D (multicast)';
  return 'E (reserved)';
}

function subnetInfo(ipNums, prefix) {
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new Error('Prefix length must be a whole number from 0 to 32.');
  }
  var ip = ipToInt(ipNums);
  var mask = prefixToMaskInt(prefix);
  var network = (ip & mask) >>> 0;
  var broadcast = (network | (~mask >>> 0)) >>> 0;
  var total = Math.pow(2, 32 - prefix);
  var first, last, usable, note = '';
  if (prefix === 32) {
    first = last = network; usable = 1;
    note = 'A /32 is a single host route.';
  } else if (prefix === 31) {
    first = network; last = broadcast; usable = 2;
    note = 'A /31 is used for point-to-point links: both addresses are usable, no network or broadcast address is reserved.';
  } else {
    first = network + 1; last = broadcast - 1; usable = total - 2;
  }
  return {
    ip: intToIp(ip), prefix: prefix,
    netmask: intToIp(mask), wildcard: intToIp((~mask) >>> 0),
    network: intToIp(network), broadcast: intToIp(broadcast),
    firstHost: intToIp(first), lastHost: intToIp(last),
    total: total, usable: usable, note: note,
    type: classify(ipNums), ipClass: ipClass(ipNums),
    cidr: intToIp(network) + '/' + prefix
  };
}

function readInputs() {
  var ipNums = parseIpv4($('ipInput').value);
  var prefix = Number($('prefixInput').value);
  if ($('prefixInput').value === '' || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new Error('Prefix length must be a whole number from 0 to 32.');
  }
  return { ipNums: ipNums, prefix: prefix };
}

function renderTable(el, rows) {
  el.textContent = '';
  var table = document.createElement('table');
  rows.forEach(function (r) {
    var tr = document.createElement('tr');
    var th = document.createElement('th'); th.textContent = r[0];
    var td = document.createElement('td'); td.textContent = r[1];
    tr.appendChild(th); tr.appendChild(td); table.appendChild(tr);
  });
  el.appendChild(table);
}

function calculate() {
  $('errorOut').textContent = '';
  var input;
  try { input = readInputs(); }
  catch (e) {
    $('errorOut').textContent = e.message;
    $('resultOut').textContent = '';
    $('binaryOut').textContent = 'Fix the input, then press Calculate.';
    return null;
  }
  var info = subnetInfo(input.ipNums, input.prefix);
  $('maskInput').value = info.netmask;
  var rows = [
    ['CIDR notation', info.cidr],
    ['IP address', info.ip],
    ['Network address', info.network],
    ['Broadcast address', info.broadcast],
    ['First usable host', info.firstHost],
    ['Last usable host', info.lastHost],
    ['Netmask', info.netmask],
    ['Wildcard mask', info.wildcard],
    ['Total addresses', info.total.toLocaleString('en-IN')],
    ['Usable hosts', info.usable.toLocaleString('en-IN')],
    ['Address type', info.type],
    ['Legacy class', info.ipClass]
  ];
  if (info.note) rows.push(['Note', info.note]);
  renderTable($('resultOut'), rows);
  var maskNums = parseIpv4(info.netmask);
  var netNums = parseIpv4(info.network);
  $('binaryOut').textContent =
    'IP      ' + binaryOf(input.ipNums) + '\n' +
    'Mask    ' + binaryOf(maskNums) + '\n' +
    'Network ' + binaryOf(netNums) + '\n' +
    'First ' + info.prefix + ' bits are the network part, the rest are host bits.';
  return info;
}

function splitSubnet() {
  $('splitError').textContent = '';
  var base = calculate();
  if (!base) {
    $('splitError').textContent = 'Fix the main subnet first, then split it.';
    return;
  }
  var newPrefix = Number($('splitPrefixInput').value);
  if (!Number.isInteger(newPrefix) || newPrefix < 0 || newPrefix > 32) {
    $('splitError').textContent = 'New prefix length must be a whole number from 0 to 32.';
    return;
  }
  if (newPrefix <= base.prefix) {
    $('splitError').textContent = 'New prefix must be larger than the current /' + base.prefix + ' to split into smaller subnets.';
    $('splitOut').textContent = '';
    return;
  }
  var count = Math.pow(2, newPrefix - base.prefix);
  var size = Math.pow(2, 32 - newPrefix);
  var start = ipToInt(parseIpv4(base.network));
  var shown = Math.min(count, 64);
  var wrap = $('splitOut');
  wrap.textContent = '';
  var summary = document.createElement('p');
  summary.className = 'hint';
  summary.textContent = 'Splitting ' + base.cidr + ' into /' + newPrefix + ' gives ' + count +
    ' subnets of ' + size.toLocaleString('en-IN') + ' addresses each' +
    (count > shown ? ' (showing first ' + shown + ')' : '') + '.';
  wrap.appendChild(summary);
  var tableWrap = document.createElement('div');
  tableWrap.className = 'tablewrap';
  var table = document.createElement('table');
  var head = document.createElement('tr');
  ['Subnet', 'Network', 'Host range', 'Broadcast'].forEach(function (h) {
    var th = document.createElement('th'); th.textContent = h; head.appendChild(th);
  });
  table.appendChild(head);
  for (var i = 0; i < shown; i++) {
    var net = start + i * size;
    var info = subnetInfo(parseIpv4(intToIp(net)), newPrefix);
    var tr = document.createElement('tr');
    [info.cidr, info.network, info.firstHost + ' - ' + info.lastHost, info.broadcast].forEach(function (v) {
      var td = document.createElement('td'); td.textContent = v; tr.appendChild(td);
    });
    table.appendChild(tr);
  }
  tableWrap.appendChild(table);
  wrap.appendChild(tableWrap);
}

function parseIpv6(str) {
  var text = String(str || '').trim().toLowerCase();
  if (!text) throw new Error('Type an IPv6 address first, like 2001:db8::1.');
  if (text.indexOf('.') !== -1) throw new Error('IPv4-mapped IPv6 forms are not covered in this basics checker. Use hex groups only.');
  var halves = text.split('::');
  if (halves.length > 2) throw new Error('Invalid IPv6: the double colon compression may appear only once.');
  function parsePart(part) {
    if (!part) return [];
    return part.split(':').map(function (g) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) throw new Error('Invalid IPv6 group "' + g + '": each group is 1 to 4 hex digits.');
      return parseInt(g, 16);
    });
  }
  var groups;
  if (halves.length === 2) {
    var left = parsePart(halves[0]);
    var right = parsePart(halves[1]);
    if (left.length + right.length > 7) throw new Error('Invalid IPv6: with :: compression the written groups must total fewer than 8.');
    groups = left.slice();
    while (groups.length < 8 - right.length) groups.push(0);
    groups = groups.concat(right);
  } else {
    groups = parsePart(text);
    if (groups.length !== 8) throw new Error('Invalid IPv6: without :: compression it needs exactly 8 groups, this has ' + groups.length + '.');
  }
  return groups;
}
function classifyIpv6(groups) {
  var allZero = groups.every(function (g) { return g === 0; });
  if (allZero) return 'Unspecified address (::)';
  if (groups.slice(0, 7).every(function (g) { return g === 0; }) && groups[7] === 1) return 'Loopback (::1, this device)';
  if ((groups[0] & 0xffc0) === 0xfe80) return 'Link-local (fe80::/10, same local link only)';
  if ((groups[0] & 0xfe00) === 0xfc00) return 'Unique local (fc00::/7, private)';
  if ((groups[0] & 0xff00) === 0xff00) return 'Multicast (ff00::/8)';
  if (groups[0] === 0x2001 && groups[1] === 0x0db8) return 'Documentation example range (2001:db8::/32)';
  if ((groups[0] & 0xe000) === 0x2000) return 'Global unicast (public)';
  return 'Reserved or special range';
}
function checkIpv6() {
  $('ipv6Error').textContent = '';
  var groups;
  try { groups = parseIpv6($('ipv6Input').value); }
  catch (e) {
    $('ipv6Error').textContent = e.message;
    $('ipv6Out').textContent = '';
    return;
  }
  var expanded = groups.map(function (g) { return g.toString(16).padStart(4, '0'); }).join(':');
  renderTable($('ipv6Out'), [
    ['Expanded form', expanded],
    ['Address type', classifyIpv6(groups)],
    ['Size', '128 bits, 8 groups of 16 bits']
  ]);
}

document.addEventListener('DOMContentLoaded', function () {
  $('calcBtn').addEventListener('click', calculate);
  $('splitBtn').addEventListener('click', splitSubnet);
  $('ipv6Btn').addEventListener('click', checkIpv6);
  $('prefixInput').addEventListener('change', function () {
    var prefix = Number($('prefixInput').value);
    if (Number.isInteger(prefix) && prefix >= 0 && prefix <= 32) {
      $('maskInput').value = intToIp(prefixToMaskInt(prefix));
    }
    calculate();
  });
  $('maskInput').addEventListener('change', function () {
    $('errorOut').textContent = '';
    try {
      var prefix = maskToPrefix(parseIpv4($('maskInput').value));
      $('prefixInput').value = prefix;
      calculate();
    } catch (e) {
      $('errorOut').textContent = e.message;
    }
  });
  $('splitCountInput').addEventListener('change', function () {
    var wanted = Number($('splitCountInput').value);
    var basePrefix = Number($('prefixInput').value);
    if (!Number.isInteger(wanted) || wanted < 1) return;
    var bits = Math.ceil(Math.log2(wanted));
    if (Number.isInteger(basePrefix) && basePrefix + bits <= 32) {
      $('splitPrefixInput').value = basePrefix + bits;
    }
  });
  calculate();
  checkIpv6();
});
