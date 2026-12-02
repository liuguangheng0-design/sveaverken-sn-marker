// ==UserScript==
// @name         斯维垦设备 SN 访问标记
// @namespace    https://sveaverken-sn-marker.local/
// @version      1.0.92
// @updateURL    https://cdn.jsdelivr.net/gh/liuguangheng0-design/sveaverken-sn-marker@latest/sveaverken-sn-marker.user.js
// @downloadURL  https://cdn.jsdelivr.net/gh/liuguangheng0-design/sveaverken-sn-marker@latest/sveaverken-sn-marker.user.js
// @homepageURL  https://github.com/liuguangheng0-design/sveaverken-sn-marker
// @description  提供设备访问标记、异常快捷跳转、地图摘要、实时画面质量、补光灯、告警/维保/操作记录、视频预览与下载和端口告警复制；顶部 FEATURE_FLAGS 可逐项开关。
// @match        https://sveaverken-saas-operate-ne.sveaverken.com/*
// @match        https://uop-ne.sveaverken.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addStyle
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// @grant        GM_setClipboard
// @grant        GM_download
// @grant        unsafeWindow
// ==/UserScript==

(() => {
  'use strict';

  const SCRIPT_VERSION = '1.0.92';

  // ===== 功能开关 =====
  // true = 开启，false = 关闭。修改后保存脚本并刷新斯维垦页面即可生效。
  // 关闭功能时，脚本会同时停止对应操作并清理该功能已插入的界面。
  const FEATURE_FLAGS = Object.freeze({
    accessMarker: true,   // 异常设备访问标记、颜色面板、访问记录
    abnormalJump: true,   // 右下角“异常列表”快捷跳转
    mapSummary: true,     // 地图名称、节点、所在国家摘要
    networkLatency: false, // 顶部网络延迟（默认关闭，不再显示或轮询）
    videoMetrics: true,   // 远程控制实时画面质量（帧率、帧间隔）
    fillLight: true,      // 补光灯快捷控制
    abnormalRecords: true,// 最近 10 条设备异常及接口读取
    repairRecords: true,  // 维保记录及接口读取
    operationRecords: true, // 最近 10 条设备操作记录及接口读取
    videoPreview: true,   // 设备异常右侧“查看视频”
    portAlarmCopy: true   // 设备异常行内“开端口复制告警”按钮
  });

  const APP_ORIGIN = 'https://sveaverken-saas-operate-ne.sveaverken.com';
  const WORKSPACE_SHELL_ORIGIN = 'https://uop-ne.sveaverken.com';
  const NAVIGATE_ABNORMAL_REQUEST = 'sveaverken:abnormal-navigate-v1';
  const NAVIGATE_ABNORMAL_ACK = 'sveaverken:abnormal-navigate-ack-v1';
  const OPEN_VIDEO_REQUEST = 'sveaverken:open-video-request-v1';
  const OPEN_VIDEO_ACK = 'sveaverken:open-video-ack-v1';
  const WORKSPACE_BRIDGE_PING = 'sveaverken:workspace-bridge-ping-v1';
  const WORKSPACE_BRIDGE_PONG = 'sveaverken:workspace-bridge-pong-v1';
  const WORKSPACE_UPDATE_MENU = 'update_menu';
  const REMOTE_ACCESS_OPEN_API_PATH = '/ahgw/admin/remote/push/access/up';
  const ALARM_PORT_RETRY_COUNT = 8;
  const ALARM_PORT_RETRY_DELAY_MS = 750;

  const PLUGIN_LANGUAGE_KEY = 'sveaverkenGmPluginLanguageV1';
  let pluginLocale = 'zh-CN';

  const EN_UI_TEXT = Object.freeze({
    '关闭': 'Close',
    '重试': 'Retry',
    '未知时间': 'Unknown time',
    '时间未知': 'Unknown time',
    '灰色': 'Gray',
    '红色': 'Red',
    '蓝色': 'Blue',
    '橙色': 'Amber',
    '已访问设备': 'Visited devices',
    '标记颜色': 'Marker color',
    '选择标记颜色': 'Choose marker color',
    '撤销最近一次': 'Undo latest',
    '清除全部': 'Clear all',
    '再点一次确认': 'Click again to confirm',
    '设备访问标记': 'Device access marks',
    '访问标记': 'Access marks',
    '打开设备访问标记面板': 'Open device access marker panel',
    '异常列表': 'Alarm list',
    '跳到异常列表并刷新': 'Jump to alarm list and refresh',
    '一键跳转并刷新': 'Jump & refresh',
    '正在切换并刷新…': 'Switching & refreshing…',
    '已进入并刷新': 'Opened & refreshed',
    '跳转失败，点击重试': 'Jump failed; click to retry',
    '正在切换到推料机列表…': 'Switching to stacker list…',
    '无法切换设备菜单，请重试': 'Could not switch device menu; try again',
    '正在刷新设备列表…': 'Refreshing device list…',
    '暂无访问标记': 'No access marks',
    '接收中断': 'Receiving interrupted',
    '接收不稳': 'Receiving unstable',
    '接收正常': 'Receiving normally',
    '帧率': 'FPS',
    '到帧间隔': 'Frame gap',
    '网络延迟：': 'Network latency: ',
    '补光灯快捷控制': 'Fill-light quick control',
    '准备中…': 'Preparing…',
    '正在准备补光灯控制': 'Preparing fill-light control',
    '切换中…': 'Switching…',
    '正在切换补光灯': 'Switching fill light',
    '切换失败': 'Switch failed',
    '补光灯切换失败': 'Failed to switch fill light',
    '元器件状态未能保持折叠': 'Could not keep component status collapsed',
    '上报已开启，但暂未收到补光灯状态，请稍后重试': 'Reporting is on, but fill-light status is not available yet. Try again shortly.',
    '补光灯状态未改变': 'Fill-light status did not change',
    '开': 'On',
    '车机时间': 'Device time',
    '中国时间': 'China time',
    '记录信息': 'Record',
    '告警位置': 'Alarm location',
    '维保日期': 'Maintenance date',
    '维保主题': 'Maintenance subject',
    '操作时间': 'Time',
    '操作用户': 'User',
    '操作模块': 'Module',
    '操作描述': 'Description',
    '查看位置': 'View location',
    '查看视频': 'View video',
    '查视频': 'Find video',
    '开端口复制告警': 'Open port & copy alarm',
    '查询中…': 'Searching…',
    '打开中…': 'Opening…',
    '告警记录读取失败：': 'Failed to load alarm records: ',
    '维保记录读取失败：': 'Failed to load maintenance records: ',
    '操作记录读取失败：': 'Failed to load operation records: ',
    '正在读取告警记录…': 'Loading alarm records…',
    '正在读取维保记录…': 'Loading maintenance records…',
    '正在读取操作记录…': 'Loading operation records…',
    '最近 30 天无设备异常记录': 'No device alarms in the last 30 days',
    '暂无维保记录': 'No maintenance records',
    '暂无操作记录': 'No operation records',
    '仅异常列表显示': 'Alarm list only',
    '播放视频': 'Play video',
    '重试播放': 'Retry playback',
    '重新播放': 'Play again',
    '设备视频': 'Device video',
    '关闭视频': 'Close video',
    '上一个视频': 'Previous video',
    '下一个视频': 'Next video',
    '上一段': 'Previous',
    '下一段': 'Next',
    '左右滑动或按 ← → 切换视频': 'Swipe horizontally or press ← → to switch',
    '下载视频': 'Download video',
    '正在播放｜播放器内可调节音量和进度': 'Playing | Adjust volume and progress in the player',
    '告警位置打开失败': 'Could not open alarm location',
    '视频地址已就绪，正在加载…': 'Video URL is ready; loading…',
    '正在打开告警位置…': 'Opening alarm location…',
    '关闭告警位置': 'Close alarm location',
    '告警位置地图': 'Alarm location map',
    '设备异常、维保与操作记录': 'Alarms, maintenance & operations',
    '异常 + 维保 + 操作': 'Alarms + Maintenance + Operations',
    '设备异常与维保记录': 'Device alarms & maintenance',
    '异常 + 维保': 'Alarms + Maintenance',
    '设备异常与操作记录': 'Device alarms & operations',
    '异常 + 操作': 'Alarms + Operations',
    '维保与操作记录': 'Maintenance & operations',
    '维保 + 操作': 'Maintenance + Operations',
    '维保记录': 'Maintenance records',
    '操作记录': 'Operation records',
    '近 30 天 · 仅设备异常': 'Last 30 days · Device alarms only',
    '正在开端口…': 'Opening port…',
    '已复制 ✓': 'Copied ✓',
    '失败，点击重试': 'Failed; click to retry',
    '未识别到当前设备 SN，请稍后重试': 'Device SN not found; try again shortly',
    '端口或复制失败：': 'Port opening or copy failed: '
  });

  function tr(zhText, enText) {
    if (pluginLocale !== 'en-US') return zhText;
    return enText == null ? (EN_UI_TEXT[String(zhText)] || zhText) : enText;
  }

  function compactLocaleText(value) {
    return String(value == null ? '' : value)
      .normalize('NFKC')
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function normalizePluginLocale(value) {
    const text = compactLocaleText(value);
    if (!text) return '';
    if (/^(?:zh|cn)(?:[-_]|$)|中文|chinese/.test(text)) return 'zh-CN';
    return 'en-US';
  }

  function readUopLanguageRaw() {
    const values = [];
    try {
      const queryLanguage = new URLSearchParams(location.search).get('lang');
      if (queryLanguage) values.push(queryLanguage);
    } catch {}
    try {
      const raw = localStorage.getItem('UOP_IFRAME_DATA');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed) values.push(parsed.lang, parsed.language, parsed.locale);
      }
    } catch {}
    try {
      if (typeof UOP_IFRAME_DATA === 'object' && UOP_IFRAME_DATA) {
        values.push(UOP_IFRAME_DATA.lang, UOP_IFRAME_DATA.language, UOP_IFRAME_DATA.locale);
      }
    } catch {}
    const label = document.querySelector('.show-lang-wrap .lang-txt') || document.querySelector('.lang-txt');
    values.push(label && label.textContent);
    values.push(document.documentElement && document.documentElement.lang);
    return values.find(value => normalizePluginLocale(value)) || '';
  }

  function detectBusinessPluginLocale() {
    let stored = '';
    try {
      stored = typeof GM_getValue === 'function'
        ? GM_getValue(PLUGIN_LANGUAGE_KEY, '')
        : '';
    } catch {}
    return normalizePluginLocale(readUopLanguageRaw())
      || normalizePluginLocale(stored)
      || 'zh-CN';
  }

  function captureWorkspacePluginLanguageOnce() {
    let attempts = 0;
    const capture = () => {
      const raw = readUopLanguageRaw();
      const locale = normalizePluginLocale(raw);
      if (locale) {
        pluginLocale = locale;
        document.documentElement.dataset.sveavPluginLocale = locale;
        try {
          if (typeof GM_setValue === 'function') GM_setValue(PLUGIN_LANGUAGE_KEY, locale);
        } catch {}
        return;
      }
      attempts += 1;
      if (attempts < 12) window.setTimeout(capture, 250);
    };
    capture();
  }

  function nativeAliasesFor(label) {
    if (NATIVE_LABELS[label]) return NATIVE_LABELS[label];
    return Object.values(NATIVE_LABELS).find(aliases => nativeTextMatches(label, aliases)) || [label];
  }

  function nativeTextMatches(value, aliases) {
    const text = compactLocaleText(value);
    return (aliases || []).some(alias => compactLocaleText(alias) === text);
  }

  function nativeTextStartsWith(value, aliases) {
    const text = compactLocaleText(value);
    return (aliases || []).some(alias => text.startsWith(compactLocaleText(alias)));
  }

  function nativeTextIncludes(value, aliases) {
    const text = compactLocaleText(value);
    return (aliases || []).some(alias => text.includes(compactLocaleText(alias)));
  }

  function isAbnormalFilterText(value) {
    const text = compactLocaleText(value);
    return /(?:异常|abnormal|anomal|fault|alarm|warning|st[oö]rung|fehler|avaria|anomalie|afwijking|nieprawid|ошиб|障害|avvikelse|poikkeama|anomalia)/i.test(text)
      && /\d/.test(text);
  }

  function isAbnormalStatusText(value) {
    return /(?:异常|異常|abnormal|anomal|fault|alarm|warning|st[oö]rung|fehler|avaria|anomalie|afwijking|nieprawid|ошиб|障害|avvikelse|poikkeama|anomalia)/i
      .test(String(value || ''));
  }

  const NATIVE_LABELS = Object.freeze({
    deviceManagement: ['设备管理', 'device management', 'device details', 'view details', 'details', 'gestion des appareils', 'apparaatbeheer', 'geräteverwaltung'],
    stacker: ['推料机', 'stacker', 'empileur', 'stapelaar', 'stapler'],
    logAlarm: ['日志告警', 'alarm logs', 'alert logs', 'journaux d’alerte', 'waarschuwingslogs', 'protokollwarnungen'],
    allDevices: ['所有设备', '全部设备', 'all devices', 'tous les appareils', 'alle apparaten', 'alle geräte'],
    remoteControl: ['远程控制', 'remote control', 'télécommande', 'afstandsbediening', 'fernsteuerung'],
    faultAlarm: ['故障告警信息', 'fault alarm information', 'alarm information', 'warning info', 'warning information', 'fault information', 'device alarm information', 'störungsalarminformationen'],
    componentStatus: ['元器件状态', 'component status', 'componentstatus', 'komponentenstatus'],
    reportSwitch: ['上报开关', 'report switch', 'rapportschakelaar', 'meldeschalter'],
    fillLightStatus: ['补光灯状态', 'fill light status', 'status verlichting', 'lichtstatus'],
    mapName: ['地图名称', 'map name', 'nom de la carte', 'kaartnaam', 'kartenname'],
    country: ['所在国家', 'country', 'pays', 'land'],
    expand: ['点击展开', 'click to expand', 'cliquer pour développer', 'klik om uit te vouwen', 'zum ausklappen klicken'],
    collapse: ['点击折叠', 'click to collapse', 'cliquer pour réduire', 'klik om in te vouwen', 'zum einklappen klicken'],
    enabledState: ['已开启', 'on', 'enabled', 'activé', 'ingeschakeld', 'eingeschaltet'],
    disabledState: ['已关闭', 'off', 'disabled', 'désactivé', 'uitgeschakeld', 'ausgeschaltet'],
    highSpeed: ['高速', 'high speed', 'vitesse élevée', 'hoge snelheid', 'hohe geschwindigkeit'],
    deviceEscape: ['设备脱困模式', 'device escape mode', 'escape mode', 'mode d’évasion', 'ontsnappingsmodus', 'gerätebefreiungsmodus'],
    emergencyStop: ['紧急停止', 'emergency stop', 'arrêt d’urgence', 'noodstop', 'not-aus'],
    currentCoordinate: ['当前坐标', 'current coordinates', 'coordonnées actuelles', 'huidige coördinaten', 'aktuelle koordinaten'],
    deviceSn: ['设备SN', 'device SN', 'device serial number', 'apparaat-SN', 'geräte-SN'],
    videoLogs: ['视频/日志', '视频日志', '日志视频', 'video/logs', 'video logs', 'log videos', 'vidéo/journaux']
  });

  if (window.__sveaverkenGmSnMarkerLoaded) return;
  window.__sveaverkenGmSnMarkerLoaded = true;

  // 外层工作台和业务 iframe 是不同源。外层只安装一个很小的菜单桥接：
  // 收到业务页请求后，真实点击左侧“设备管理 -> 推料机”，而不是刷新整页。
  if (window.top === window && location.origin === WORKSPACE_SHELL_ORIGIN) {
    pluginLocale = detectBusinessPluginLocale();
    document.documentElement.dataset.sveavPluginLocale = pluginLocale;
    captureWorkspacePluginLanguageOnce();
    if (FEATURE_FLAGS.abnormalJump || FEATURE_FLAGS.videoPreview) {
      installWorkspaceShellBridge();
    }
    return;
  }

  const KEYS = {
    visited: 'sveaverkenGmSnMarkerVisitedV1',
    settings: 'sveaverkenGmSnMarkerSettingsV1',
    managed: 'sveaverkenGmSnMarkerManagedWatchesV1',
    mapSummaries: 'sveaverkenGmDeviceMapSummariesV1',
    pendingMapSummary: 'sveaverkenGmPendingMapSummaryV1',
    networkLatencies: 'sveaverkenGmDeviceNetworkLatenciesV1',
  };

  const PALETTES = {
    gray: { background: 'rgba(71, 84, 103, 0.06)', label: '灰色' },
    red: { background: 'rgba(220, 38, 38, 0.09)', label: '红色' },
    blue: { background: 'rgba(56, 123, 166, 0.10)', label: '蓝色' },
    amber: { background: 'rgba(218, 142, 36, 0.11)', label: '橙色' },
  };

  const LEGACY_COLOR_ALIASES = {
    violet: 'gray',
    green: 'red',
    orange: 'amber'
  };

  const DEFAULT_SETTINGS = { color: 'gray' };
  const PENDING_MAP_MAX_AGE = 30 * 60 * 1000;
  const DEVICE_LIST_PATH = '/visionpush';
  const JUMP_PENDING_KEY = 'sveaverkenGmAbnormalJumpPendingV1';
  const NAV_CONTEXT_KEY = 'sveaverkenGmNavigationContextV1';
  const AUTH_QUERY_KEYS = ['token', 'loadType', 'from', 'lang', 'platformId'];
  const FAULT_RECORD_LIMIT = 10;
  const FAULT_VISIBLE_RECORD_LIMIT = 5;
  const FAULT_LOCATION_HIGHLIGHT_MIN_COUNT = 3;
  const FAULT_LOCATION_HIGHLIGHT_COLORS = Object.freeze([
    {
      background: 'rgba(255, 207, 92, .34)',
      border: 'rgba(210, 139, 26, .74)',
      accent: '#e4a72e',
      numberBackground: 'rgba(235, 166, 43, .28)',
      numberColor: '#8a5410'
    },
    {
      background: 'rgba(112, 167, 224, .24)',
      border: 'rgba(63, 121, 183, .68)',
      accent: '#4f8dca',
      numberBackground: 'rgba(96, 153, 211, .27)',
      numberColor: '#315f8c'
    },
    {
      background: 'rgba(100, 190, 142, .24)',
      border: 'rgba(50, 145, 101, .66)',
      accent: '#42a272',
      numberBackground: 'rgba(78, 174, 127, .26)',
      numberColor: '#28694e'
    },
    {
      background: 'rgba(222, 145, 168, .22)',
      border: 'rgba(182, 89, 119, .62)',
      accent: '#cf6f8d',
      numberBackground: 'rgba(218, 125, 151, .24)',
      numberColor: '#8a3651'
    }
  ]);
  const FAULT_RECORD_API_PATH = '/ahgw/admin/push/device/warnRecord';
  const CHINA_TIME_ZONE = 'Asia/Shanghai';
  const COUNTRY_TIME_ZONES = Object.freeze({
    '中国': 'Asia/Shanghai',
    'china': 'Asia/Shanghai',
    '丹麦': 'Europe/Copenhagen',
    'denmark': 'Europe/Copenhagen',
    '德国': 'Europe/Berlin',
    'germany': 'Europe/Berlin',
    '挪威': 'Europe/Oslo',
    'norway': 'Europe/Oslo',
    '瑞典': 'Europe/Stockholm',
    'sweden': 'Europe/Stockholm',
    '芬兰': 'Europe/Helsinki',
    'finland': 'Europe/Helsinki',
    '冰岛': 'Atlantic/Reykjavik',
    'iceland': 'Atlantic/Reykjavik',
    '荷兰': 'Europe/Amsterdam',
    'netherlands': 'Europe/Amsterdam',
    '比利时': 'Europe/Brussels',
    'belgium': 'Europe/Brussels',
    '法国': 'Europe/Paris',
    'france': 'Europe/Paris',
    '西班牙': 'Europe/Madrid',
    'spain': 'Europe/Madrid',
    '葡萄牙': 'Europe/Lisbon',
    'portugal': 'Europe/Lisbon',
    '意大利': 'Europe/Rome',
    'italy': 'Europe/Rome',
    '瑞士': 'Europe/Zurich',
    'switzerland': 'Europe/Zurich',
    '奥地利': 'Europe/Vienna',
    'austria': 'Europe/Vienna',
    '波兰': 'Europe/Warsaw',
    'poland': 'Europe/Warsaw',
    '捷克': 'Europe/Prague',
    'czechia': 'Europe/Prague',
    '斯洛伐克': 'Europe/Bratislava',
    'slovakia': 'Europe/Bratislava',
    '匈牙利': 'Europe/Budapest',
    'hungary': 'Europe/Budapest',
    '斯洛文尼亚': 'Europe/Ljubljana',
    'slovenia': 'Europe/Ljubljana',
    '克罗地亚': 'Europe/Zagreb',
    'croatia': 'Europe/Zagreb',
    '罗马尼亚': 'Europe/Bucharest',
    'romania': 'Europe/Bucharest',
    '保加利亚': 'Europe/Sofia',
    'bulgaria': 'Europe/Sofia',
    '希腊': 'Europe/Athens',
    'greece': 'Europe/Athens',
    '爱沙尼亚': 'Europe/Tallinn',
    'estonia': 'Europe/Tallinn',
    '拉脱维亚': 'Europe/Riga',
    'latvia': 'Europe/Riga',
    '立陶宛': 'Europe/Vilnius',
    'lithuania': 'Europe/Vilnius',
    '乌克兰': 'Europe/Kyiv',
    'ukraine': 'Europe/Kyiv',
    '英国': 'Europe/London',
    'united kingdom': 'Europe/London',
    'uk': 'Europe/London',
    '爱尔兰': 'Europe/Dublin',
    'ireland': 'Europe/Dublin',
    '土耳其': 'Europe/Istanbul',
    'turkey': 'Europe/Istanbul',
    '俄罗斯': 'Europe/Moscow',
    'russia': 'Europe/Moscow',
    '美国': 'America/New_York',
    'united states': 'America/New_York',
    'usa': 'America/New_York',
    '加拿大': 'America/Toronto',
    'canada': 'America/Toronto',
    '墨西哥': 'America/Mexico_City',
    'mexico': 'America/Mexico_City',
    '巴西': 'America/Sao_Paulo',
    'brazil': 'America/Sao_Paulo',
    '阿根廷': 'America/Argentina/Buenos_Aires',
    'argentina': 'America/Argentina/Buenos_Aires',
    '智利': 'America/Santiago',
    'chile': 'America/Santiago',
    '乌拉圭': 'America/Montevideo',
    'uruguay': 'America/Montevideo',
    '巴拉圭': 'America/Asuncion',
    'paraguay': 'America/Asuncion',
    '秘鲁': 'America/Lima',
    'peru': 'America/Lima',
    '哥伦比亚': 'America/Bogota',
    'colombia': 'America/Bogota',
    '厄瓜多尔': 'America/Guayaquil',
    'ecuador': 'America/Guayaquil',
    '玻利维亚': 'America/La_Paz',
    'bolivia': 'America/La_Paz',
    '委内瑞拉': 'America/Caracas',
    'venezuela': 'America/Caracas',
    '澳大利亚': 'Australia/Sydney',
    'australia': 'Australia/Sydney',
    '新西兰': 'Pacific/Auckland',
    'new zealand': 'Pacific/Auckland',
    '日本': 'Asia/Tokyo',
    'japan': 'Asia/Tokyo',
    '韩国': 'Asia/Seoul',
    'south korea': 'Asia/Seoul',
    '印度': 'Asia/Kolkata',
    'india': 'Asia/Kolkata',
    '泰国': 'Asia/Bangkok',
    'thailand': 'Asia/Bangkok',
    '越南': 'Asia/Ho_Chi_Minh',
    'vietnam': 'Asia/Ho_Chi_Minh',
    '马来西亚': 'Asia/Kuala_Lumpur',
    'malaysia': 'Asia/Kuala_Lumpur',
    '新加坡': 'Asia/Singapore',
    'singapore': 'Asia/Singapore',
    '印度尼西亚': 'Asia/Jakarta',
    'indonesia': 'Asia/Jakarta',
    '菲律宾': 'Asia/Manila',
    'philippines': 'Asia/Manila',
    '阿联酋': 'Asia/Dubai',
    'united arab emirates': 'Asia/Dubai',
    '沙特阿拉伯': 'Asia/Riyadh',
    'saudi arabia': 'Asia/Riyadh',
    '以色列': 'Asia/Jerusalem',
    'israel': 'Asia/Jerusalem',
    '南非': 'Africa/Johannesburg',
    'south africa': 'Africa/Johannesburg',
    '埃及': 'Africa/Cairo',
    'egypt': 'Africa/Cairo',
    '摩洛哥': 'Africa/Casablanca',
    'morocco': 'Africa/Casablanca'
  });
  const LIVE_DEVICE_CLOCK_RE = /车机时间\s*[:：]\s*(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})/;
  const LIVE_DEVICE_OFFSET_CACHE_MS = 10 * 1000;
  let liveDeviceChinaOffsetCache = null;
  let liveDeviceChinaOffsetFetchedAt = 0;
  const REPAIR_RECORD_API_PATH = '/ahgw/admin/device/repair/page';
  const REPAIR_RECORD_LIMIT = 5;
  const OPERATION_RECORD_API_PATH = '/ahgw/admin/push/device/operationlog/list';
  const OPERATION_RECORD_LIMIT = 10;
  const DEVICE_INFO_API_PATH = '/ahgw/admin/devicePush/getDeviceInfoBySn';
  const NETWORK_LATENCY_REFRESH_MS = 5 * 1000;
  const VIDEO_METRICS_SAMPLE_MS = 5 * 1000;
  const VIDEO_METRICS_REFRESH_MS = 1000;
  const VIDEO_METRICS_UNSTABLE_AFTER_MS = 1000;
  const VIDEO_METRICS_STALLED_AFTER_MS = 3000;
  const ALARM_VIDEO_SEARCH_TTL_MS = 2 * 60 * 1000;
  const ALARM_VIDEO_RANGE_MINUTES = 10;
  const ALARM_VIDEO_LOG_PATH = '/videoLog';
  const ALARM_VIDEO_LOG_API_PATH = '/ahgw/admin/deviceLog/page';
  const ALARM_VIDEO_LOG_TYPE = 0;
  const ALARM_VIDEO_DEVICE_TYPE = 205;
  const ALARM_LOCATION_PREVIEW_PATH = '/alarmRecord';
  const ALARM_VIDEO_API_PAGE_SIZE = 50;
  const ALARM_VIDEO_CREDENTIALS_API_PATH = '/ahgw/admin/index/getCredentials';
  const ALARM_VIDEO_MODULE_IMPORT_TIMEOUT_MS = 4000;
  const ALARM_PENDING_VIDEO_SEARCH_KEY = 'SVEAVERKEN_PENDING_ALARM_VIDEO_SEARCH_V1';
  const ALARM_WALL_TIME_RE = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})$/;
  const PLATFORM_HEADER_VALUE = '1704680344294240257';
  const gm = {
    get(name, fallback) {
      try {
        return typeof GM_getValue === 'function' ? GM_getValue(name, fallback) : fallback;
      } catch {
        return fallback;
      }
    },
    set(name, value) {
      try {
        if (typeof GM_setValue === 'function') GM_setValue(name, value);
      } catch {
        // The page can still be marked for the current session.
      }
    },
    addStyle(css) {
      try {
        if (typeof GM_addStyle === 'function') GM_addStyle(css);
      } catch {
        // Marker functionality still works without the custom styling.
      }
    },
    registerMenuCommand(label, callback) {
      try {
        if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand(label, callback);
      } catch {
        // Menu commands are optional.
      }
    },
    addValueChangeListener(name, callback) {
      try {
        if (typeof GM_addValueChangeListener === 'function') GM_addValueChangeListener(name, callback);
      } catch {
        // Cross-tab synchronization is optional.
      }
    }
  };

  pluginLocale = detectBusinessPluginLocale();
  document.documentElement.dataset.sveavPluginLocale = pluginLocale;

  let visited = normalizeVisited(gm.get(KEYS.visited, {}));
  let settings = normalizeSettings(gm.get(KEYS.settings, DEFAULT_SETTINGS));
  let managedWatches = normalizeManagedWatches(gm.get(KEYS.managed, {}));
  let mapSummaries = normalizeMapSummaries(gm.get(KEYS.mapSummaries, {}));
  let networkLatencies = normalizeNetworkLatencies(gm.get(KEYS.networkLatencies, {}));
  let pendingMapSummary = normalizePendingMapSummary(gm.get(KEYS.pendingMapSummary, null));
  let detailMapSn = '';
  let applyScheduled = false;
  let widgetHost = null;
  let widgetShadow = null;
  let panelOpen = false;
  let forceWidgetVisible = false;
  let abnormalFilterActive = false;
  let clearArmed = false;
  let clearTimer = null;
  let jumpInProgress = false;
  let jumpStateTimer = null;
  let lastNetworkLatency = { sn: '', value: '' };
  let videoMetricsImage = null;
  let videoMetricsObserver = null;
  let videoMetricsFrameTimes = [];
  let videoMetricsLastFrameAt = 0;
  let videoMetricsLastFrameSrc = '';
  let videoMetricsLastGapMs = 0;
  const faultRecordStates = new Map();
  const repairRecordStates = new Map();
  const operationRecordStates = new Map();
  const faultRecordExpandedSns = new Set();
  const networkLatencyStates = new Map();
  let alarmVideoSearchRunning = false;

  captureNavigationContext();

  function compactWorkspaceMenuText(element) {
    return String((element && element.textContent) || '').replace(/\s+/g, '');
  }

  function findWorkspaceMenuControl(label, visibleOnly = false) {
    const candidates = document.querySelectorAll(
      '.el-menu-item, .el-sub-menu__title, [role="menuitem"]'
    );
    for (const element of candidates) {
      if (!nativeTextMatches(compactWorkspaceMenuText(element), nativeAliasesFor(label))) continue;
      if (visibleOnly && !element.getClientRects().length) continue;
      return element;
    }
    return null;
  }

  function waitForWorkspaceMenuControl(label, timeout = 3500) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const check = () => {
        const control = findWorkspaceMenuControl(label, true);
        if (control) {
          resolve(control);
          return;
        }
        if (Date.now() - startedAt >= timeout) {
          reject(new Error(tr(`未找到左侧菜单：${label}`, `Could not find the left-side menu: ${label}`)));
          return;
        }
        window.setTimeout(check, 100);
      };
      check();
    });
  }

  async function openWorkspacePushFeederMenu() {
    let pushFeeder = findWorkspaceMenuControl('推料机', true);
    if (!pushFeeder) {
      const deviceGroup = findWorkspaceMenuControl('设备管理', true);
      if (!deviceGroup) throw new Error(tr('未找到左侧“设备管理”菜单', 'Could not find the Device Management menu'));
      const submenu = deviceGroup.closest('.el-sub-menu');
      const expanded =
        (submenu && submenu.classList.contains('is-opened')) ||
        deviceGroup.getAttribute('aria-expanded') === 'true';
      if (!expanded) deviceGroup.click();
      pushFeeder = await waitForWorkspaceMenuControl('推料机');
    }

    pushFeeder.click();
    return true;
  }

  function installWorkspaceShellBridge() {
    let navigationInFlight = false;
    let videoNavigationInFlight = false;

    function compactMenuText(value) {
      return String(value || '').replace(/\s+/g, '');
    }

    function postToBusiness(source, payload) {
      try {
        source.postMessage(payload, APP_ORIGIN);
      } catch {
        // The business iframe may already have navigated away.
      }
    }

    function sourceFrame(source) {
      return [...document.querySelectorAll('iframe')]
        .find(candidate => candidate.contentWindow === source) || null;
    }

    function clickInPageRealm(element) {
      const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
        ? unsafeWindow
        : window;
      pageWindow.HTMLElement.prototype.click.call(element);
    }

    function workspaceMenuHasAncestor(element, label) {
      let node = element.parentElement;
      while (node) {
        if (node.matches && node.matches('.el-sub-menu')) {
          const title = node.querySelector(':scope > .el-sub-menu__title');
          if (title && nativeTextMatches(compactMenuText(title.textContent), nativeAliasesFor(label))) return true;
        }
        node = node.parentElement;
      }
      return false;
    }

    function findWorkspaceMenuControlWithin(label, ancestorLabel) {
      return [...document.querySelectorAll(
        '.el-menu-item, .el-sub-menu__title, [role="menuitem"]'
      )].find(element => {
        if (!element.getClientRects().length) return false;
        if (!nativeTextMatches(compactMenuText(element.textContent), nativeAliasesFor(label))) return false;
        return !ancestorLabel || workspaceMenuHasAncestor(element, ancestorLabel);
      }) || null;
    }

    function waitForWorkspaceMenuControlWithin(label, ancestorLabel, timeout = 4500) {
      return new Promise((resolve, reject) => {
        const startedAt = Date.now();
        const check = () => {
          const control = findWorkspaceMenuControlWithin(label, ancestorLabel);
          if (control) {
            resolve(control);
            return;
          }
          if (Date.now() - startedAt >= timeout) {
            reject(new Error(tr(`未找到“${ancestorLabel} → ${label}”菜单`, `Could not find the menu: ${ancestorLabel} → ${label}`)));
            return;
          }
          window.setTimeout(check, 100);
        };
        check();
      });
    }

    function findWorkspaceVideoMenu() {
      return [...document.querySelectorAll('.el-menu-item, [role="menuitem"]')]
        .find(element => {
          if (!element.getClientRects().length) return false;
          const text = compactMenuText(element.textContent);
          if (!/^(?:视频[\s/&与和]*日志|日志[\s/&与和]*视频|videos?[\s/&]?logs?|logs?[\s/&]?videos?)$/i.test(text)) {
            return false;
          }
          return workspaceMenuHasAncestor(element, '推料机')
            && workspaceMenuHasAncestor(element, '日志告警');
        }) || null;
    }

    function waitForWorkspaceVideoMenu(timeout = 4500) {
      return new Promise((resolve, reject) => {
        const startedAt = Date.now();
        const check = () => {
          const menu = findWorkspaceVideoMenu();
          if (menu) {
            resolve(menu);
            return;
          }
          if (Date.now() - startedAt >= timeout) {
            reject(new Error(tr('未找到“日志告警 → 推料机 → 视频/日志”菜单', 'Could not find the Logs & Alarms → Stacker → Video/Logs menu')));
            return;
          }
          window.setTimeout(check, 100);
        };
        check();
      });
    }

    async function openWorkspaceVideoMenu() {
      let videoMenu = findWorkspaceVideoMenu();
      if (videoMenu) {
        clickInPageRealm(videoMenu);
        return true;
      }

      const logGroup = findWorkspaceMenuControlWithin('日志告警')
        || await waitForWorkspaceMenuControl('日志告警');
      const logSubmenu = logGroup.closest('.el-sub-menu');
      const logExpanded =
        (logSubmenu && logSubmenu.classList.contains('is-opened')) ||
        logGroup.getAttribute('aria-expanded') === 'true';
      if (!logExpanded) clickInPageRealm(logGroup);
      await delay(180);

      const feeder = findWorkspaceMenuControlWithin('推料机', '日志告警')
        || await waitForWorkspaceMenuControlWithin('推料机', '日志告警');
      clickInPageRealm(feeder);
      videoMenu = await waitForWorkspaceVideoMenu();
      clickInPageRealm(videoMenu);
      return true;
    }

    window.addEventListener('message', (event) => {
      if (event.origin !== APP_ORIGIN || !event.source || !event.data) return;

      if (event.data.type === WORKSPACE_BRIDGE_PING) {
        postToBusiness(event.source, {
          type: WORKSPACE_BRIDGE_PONG,
          ok: true,
          version: SCRIPT_VERSION
        });
        return;
      }

      if (event.data.type === OPEN_VIDEO_REQUEST) {
        if (!FEATURE_FLAGS.videoPreview) {
          postToBusiness(event.source, {
            type: OPEN_VIDEO_ACK,
            id: typeof event.data.id === 'string' ? event.data.id : '',
            ok: false,
            version: SCRIPT_VERSION,
            message: tr('查看视频功能已在脚本开关中关闭', 'Video preview is disabled in the script settings')
          });
          return;
        }
        const id = typeof event.data.id === 'string' ? event.data.id : '';
        if (!id || id.length > 100 || !sourceFrame(event.source)) return;
        if (videoNavigationInFlight) {
          postToBusiness(event.source, {
            type: OPEN_VIDEO_ACK,
            id,
            ok: false,
            version: SCRIPT_VERSION,
            message: tr('正在打开视频查询，请稍候', 'Opening the video search; please wait')
          });
          return;
        }

        videoNavigationInFlight = true;
        openWorkspaceVideoMenu()
          .then(() => {
            postToBusiness(event.source, {
              type: OPEN_VIDEO_ACK,
              id,
              ok: true,
              version: SCRIPT_VERSION
            });
          })
          .catch((error) => {
            postToBusiness(event.source, {
              type: OPEN_VIDEO_ACK,
              id,
              ok: false,
              version: SCRIPT_VERSION,
              message: String(error && error.message ? error.message : error)
            });
          })
          .finally(() => {
            videoNavigationInFlight = false;
          });
        return;
      }

      if (event.data.type !== NAVIGATE_ABNORMAL_REQUEST) return;
      if (!FEATURE_FLAGS.abnormalJump) {
        postToBusiness(event.source, {
          type: NAVIGATE_ABNORMAL_ACK,
          ok: false,
          version: SCRIPT_VERSION,
          message: tr('异常列表快捷跳转已在脚本开关中关闭', 'The alarm-list shortcut is disabled in the script settings')
        });
        return;
      }
      if (!sourceFrame(event.source) || navigationInFlight) return;

      navigationInFlight = true;
      openWorkspacePushFeederMenu()
        .then(() => {
          postToBusiness(event.source, {
            type: NAVIGATE_ABNORMAL_ACK,
            ok: true,
            version: SCRIPT_VERSION
          });
        })
        .catch((error) => {
          postToBusiness(event.source, {
            type: NAVIGATE_ABNORMAL_ACK,
            ok: false,
            version: SCRIPT_VERSION,
            message: String(error && error.message ? error.message : error)
          });
        })
        .finally(() => {
          navigationInFlight = false;
        });
    });
  }

  function normalizeSn(value) {
    return String(value || '').trim().replace(/\s+/g, '').toUpperCase();
  }

  function isLikelySn(value) {
    return /^[A-Z0-9][A-Z0-9._-]{6,63}$/.test(value);
  }

  function normalizeVisited(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const result = {};

    for (const [key, value] of Object.entries(raw)) {
      const sn = normalizeSn(key);
      if (!isLikelySn(sn)) continue;

      if (typeof value === 'string') {
        result[sn] = { firstAt: value, lastAt: value, count: 1 };
        continue;
      }

      if (!value || typeof value !== 'object') continue;
      const lastAt = typeof value.lastAt === 'string' ? value.lastAt : new Date().toISOString();
      result[sn] = {
        firstAt: typeof value.firstAt === 'string' ? value.firstAt : lastAt,
        lastAt,
        count: Number.isFinite(Number(value.count)) && Number(value.count) > 0
          ? Math.floor(Number(value.count))
          : 1
      };
    }

    return result;
  }

  function normalizeSettings(raw) {
    const requestedColor = raw && typeof raw === 'object' ? String(raw.color || '') : '';
    const migratedColor = LEGACY_COLOR_ALIASES[requestedColor] || requestedColor;
    const color = Object.prototype.hasOwnProperty.call(PALETTES, migratedColor)
      ? migratedColor
      : DEFAULT_SETTINGS.color;
    return { color };
  }

  function normalizeManagedWatches(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const result = {};
    for (const [key, value] of Object.entries(raw)) {
      const sn = normalizeSn(key);
      if (!isLikelySn(sn) || !value || typeof value !== 'object') continue;
      const total = Number(value.total);
      result[sn] = {
        at: typeof value.at === 'string' ? value.at : new Date().toISOString(),
        total: Number.isFinite(total) && total >= 0 ? total : null
      };
    }
    return result;
  }

  function normalizeSummaryText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function normalizeMapNodeNumber(value) {
    const match = String(value || '').match(/\d+/);
    return match ? match[0] : '';
  }

  function normalizeMapSummaryRecord(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const country = normalizeSummaryText(raw.country);
    const mapName = normalizeSummaryText(raw.mapName);
    const nodeNumber = normalizeMapNodeNumber(raw.nodeNumber);
    if (!country && !mapName && !nodeNumber) return null;

    const lastAt = typeof raw.lastAt === 'string' ? raw.lastAt : new Date().toISOString();
    return {
      country,
      mapName,
      nodeNumber,
      firstAt: typeof raw.firstAt === 'string' ? raw.firstAt : lastAt,
      lastAt
    };
  }

  function normalizeMapSummaries(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const result = {};
    for (const [key, value] of Object.entries(raw)) {
      const sn = normalizeSn(key);
      if (!isLikelySn(sn)) continue;
      const record = normalizeMapSummaryRecord(value);
      if (record) result[sn] = record;
    }
    return result;
  }

  function normalizePendingMapSummary(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const sn = normalizeSn(raw.sn);
    if (!isLikelySn(sn)) return null;
    return {
      sn,
      country: normalizeSummaryText(raw.country),
      clickedAt: typeof raw.clickedAt === 'string' ? raw.clickedAt : new Date().toISOString()
    };
  }

  function normalizeNetworkLatencyValue(raw) {
    const match = String(raw == null ? '' : raw).trim().match(/^(\d+(?:\.\d+)?)$/);
    return match ? match[1] : '';
  }

  function normalizeNetworkLatencies(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const result = {};
    for (const [key, value] of Object.entries(raw)) {
      const sn = normalizeSn(key);
      if (!isLikelySn(sn) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
      const latency = normalizeNetworkLatencyValue(value.value);
      if (!latency) continue;
      result[sn] = {
        value: latency,
        updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : new Date().toISOString()
      };
    }
    return result;
  }

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return tr('未知时间');
    return new Intl.DateTimeFormat(pluginLocale === 'en-US' ? 'en-GB' : 'zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).format(date);
  }

  function formatRecent(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return tr('时间未知');
    return new Intl.DateTimeFormat(pluginLocale === 'en-US' ? 'en-GB' : 'zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  }

  function sortedEntries() {
    return Object.entries(visited)
      .sort((a, b) => (Date.parse(b[1].lastAt) || 0) - (Date.parse(a[1].lastAt) || 0));
  }

  function saveVisited() {
    gm.set(KEYS.visited, visited);
  }

  function saveSettings() {
    gm.set(KEYS.settings, settings);
  }

  function saveManagedWatches() {
    gm.set(KEYS.managed, managedWatches);
  }

  function rememberManagedWatch(sn) {
    const total = visibleRecordTotal();
    managedWatches[sn] = {
      at: new Date().toISOString(),
      total: Number.isFinite(total) ? total : null
    };
    saveManagedWatches();
  }

  function reconcileManagedWatches() {
    const total = visibleRecordTotal();
    if (!Number.isFinite(total)) return false;

    let visitedChanged = false;
    let watchesChanged = false;
    for (const [sn, watch] of Object.entries(managedWatches)) {
      // 清理没有访问记录的孤立监控项。
      if (!visited[sn]) {
        delete managedWatches[sn];
        watchesChanged = true;
        continue;
      }

      const stillVisible = Boolean(findDeviceRowBySn(sn));
      if (watch.total != null && total < watch.total && !stillVisible) {
        // 曾访问过的异常设备已从结果中消失。清除标记记录，
        // 即使它以后再次进入异常列表，也保持未标记状态。
        delete visited[sn];
        delete managedWatches[sn];
        visitedChanged = true;
        watchesChanged = true;
        continue;
      }

      if (stillVisible && watch.total !== total) {
        watch.total = total;
        watchesChanged = true;
      }
    }

    if (visitedChanged) saveVisited();
    if (watchesChanged) saveManagedWatches();
    return visitedChanged;
  }

  function applyPalette() {
    const palette = PALETTES[settings.color] || PALETTES[DEFAULT_SETTINGS.color];
    const root = document.documentElement;
    if (!root) return;

    root.style.removeProperty('--sveav-marker-color');
    root.style.removeProperty('--sveav-marker-border');
    root.style.setProperty('--sveav-marker-bg', palette.background);
    root.classList.remove('sveav-marker-mode-background');
    root.classList.remove('sveav-marker-mode-font');
  }

  function restoreCell(cell) {
    if (!cell) return;

    if (cell.hasAttribute('data-sveav-sn')) {
      if (cell.dataset.sveavOriginalTitle === '__NONE__') {
        cell.removeAttribute('title');
      } else if (typeof cell.dataset.sveavOriginalTitle === 'string') {
        cell.setAttribute('title', cell.dataset.sveavOriginalTitle);
      }
    }

    cell.classList.remove('sveav-sn-visited');
    cell.removeAttribute('data-sveav-sn');
    cell.removeAttribute('data-sveav-original-title');
    cell.removeAttribute('data-sveav-last-at');
    cell.removeAttribute('data-sveav-count');
  }

  function rowSnFor(cell) {
    const row = cell && cell.closest ? cell.closest('tr[rowid]') : null;
    return row ? normalizeSn(row.getAttribute('rowid')) : '';
  }

  function cellSnFor(cell) {
    return cell ? normalizeSn(cell.innerText || cell.textContent || '') : '';
  }

  function restoreRow(row) {
    if (!row) return;
    row.classList.remove('sveav-sn-visited');
    row.removeAttribute('data-sveav-sn');
    row.removeAttribute('data-sveav-last-at');
    row.removeAttribute('data-sveav-count');
  }

  function setSnCellDetails(snCell, sn) {
    if (!snCell) return;
    const entry = visited[sn];
    if (!entry) return;

    if (!snCell.hasAttribute('data-sveav-original-title')) {
      snCell.dataset.sveavOriginalTitle = snCell.hasAttribute('title')
        ? snCell.getAttribute('title')
        : '__NONE__';
    }
    snCell.dataset.sveavSn = sn;
    snCell.dataset.sveavLastAt = entry.lastAt;
    snCell.dataset.sveavCount = String(entry.count);
    snCell.title = tr(
      `设备管理已访问\n最近访问：${formatDateTime(entry.lastAt)}\n累计次数：${entry.count} 次\n设备 SN：${sn}`,
      `Device management visited\nLast visit: ${formatDateTime(entry.lastAt)}\nTotal visits: ${entry.count}\nDevice SN: ${sn}`
    );
  }

  function markRow(row, sn) {
    const entry = visited[sn];
    if (!row || !entry) return;

    row.dataset.sveavSn = sn;
    row.dataset.sveavLastAt = entry.lastAt;
    row.dataset.sveavCount = String(entry.count);
    // 整行只负责背景色，不改变字重、文字颜色、文本装饰或追加任何圆圈。
    row.classList.add('sveav-sn-visited');
  }

  function markRowsForSn(sn, dataRow = findDeviceRowBySn(sn)) {
    if (!FEATURE_FLAGS.accessMarker) return false;
    if (!dataRow || !rowLooksAbnormal(dataRow)) return false;
    const normalized = normalizeSn(sn);

    for (const row of document.querySelectorAll('tr[rowid]')) {
      if (normalizeSn(row.getAttribute('rowid')) !== normalized) continue;
      markRow(row, normalized);
    }

    let snCell = null;
    for (const cell of dataRow.querySelectorAll('td')) {
      if (cellSnFor(cell) === normalized) {
        snCell = cell;
        break;
      }
    }
    setSnCellDetails(snCell, normalized);
    return true;
  }

  function hasDeviceManageAction() {
    for (const row of document.querySelectorAll('tr[rowid]')) {
      for (const action of row.querySelectorAll('button, a, [role="button"]')) {
        if (nativeTextMatches(action.textContent, NATIVE_LABELS.deviceManagement)) return true;
      }
    }
    return false;
  }

  function restoreMarkedRows() {
    const marked = document.querySelectorAll(
      'tr[data-sveav-sn], tr.sveav-sn-visited, ' +
      'td[data-sveav-sn], td.sveav-sn-visited, td[data-sveav-original-title]'
    );
    for (const element of marked) {
      if (element.tagName === 'TR') restoreRow(element);
      else restoreCell(element);
    }
  }

  function compactText(element) {
    return String((element && element.textContent) || '').replace(/\s+/g, '');
  }

  function parseInteger(text) {
    const match = String(text || '').replace(/,/g, '').match(/\d+/);
    return match ? Number(match[0]) : null;
  }

  function findVisibleAbnormalFilter() {
    const candidates = document.querySelectorAll('button, [role="button"]');
    for (const element of candidates) {
      if (!element.getClientRects().length) continue;
      if (isAbnormalFilterText(compactText(element))) return element;
    }
    return null;
  }

  function findVisibleAllDevicesTab() {
    const candidates = document.querySelectorAll(
      '.arco-tabs-tab, [role="tab"], button, a, [role="button"], [tabindex="0"]'
    );
    for (const element of candidates) {
      if (!element.getClientRects().length) continue;
      if (!nativeTextMatches(compactText(element), NATIVE_LABELS.allDevices)) continue;
      if (element.matches('.arco-tabs-tab, [role="tab"], button, a, [role="button"]')) {
        return element;
      }
    }
    return null;
  }

  function allDevicesTabIsActive(tab) {
    return Boolean(
      tab &&
      (
        tab.classList.contains('arco-tabs-tab-active') ||
        tab.getAttribute('aria-selected') === 'true' ||
        tab.closest('.arco-tabs-tab-active')
      )
    );
  }

  function isDeviceTableLoading() {
    const selectors = [
      '.vxe-loading',
      '.vxe-table--loading',
      '.arco-spin-mask',
      '.arco-table-loading',
      '.arco-spin-loading-icon'
    ];
    return [...document.querySelectorAll(selectors.join(','))].some(element => {
      if (!element.getClientRects().length) return false;
      const style = window.getComputedStyle(element);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });
  }

  function isAbnormalJumpTargetReady() {
    const tab = findVisibleAllDevicesTab();
    const filter = findVisibleAbnormalFilter();
    if (!tab || !filter || !allDevicesTabIsActive(tab)) return false;

    const abnormalCount = parseInteger(compactText(filter));
    const total = visibleRecordTotal();
    if (abnormalCount === null || total === null || total !== abnormalCount) return false;
    if (abnormalCount === 0) return true;

    const rows = visibleDeviceRows();
    return rows.length > 0 && rows.every(rowLooksAbnormal);
  }

  function waitForValue(getValue, timeout = 15000, interval = 120) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const check = () => {
        let value = null;
        try {
          value = getValue();
        } catch {
          value = null;
        }
        if (value) {
          resolve(value);
          return;
        }
        if (Date.now() - startedAt >= timeout) {
          reject(new Error(tr('等待页面刷新超时', 'Timed out waiting for the page to refresh')));
          return;
        }
        window.setTimeout(check, interval);
      };

      // 条件可能已经满足；先同步检查一次，避免无意义地多等一个轮询周期。
      check();
    });
  }

  function delay(ms) {
    return new Promise(resolve => window.setTimeout(resolve, ms));
  }

  async function waitForDeviceTableSettled(timeout = 15000) {
    // 切换标签时，标签的选中样式会立即变化，但表格请求仍在进行。必须等加载层
    // 真正消失一小段时间后再点击筛选；否则“所有设备”的迟到响应会覆盖筛选结果。
    await waitForValue(() => {
      const tab = findVisibleAllDevicesTab();
      return tab && allDevicesTabIsActive(tab) &&
        !isDeviceTableLoading() && visibleRecordTotal() !== null;
    }, timeout, 100);
    await delay(420);
    await waitForValue(() => {
      const tab = findVisibleAllDevicesTab();
      return tab && allDevicesTabIsActive(tab) && !isDeviceTableLoading();
    }, 5000, 100);
  }

  async function clickAbnormalFilterAndWait() {
    let lastError = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const filter = findVisibleAbnormalFilter();
      if (!filter) throw new Error(tr('未找到异常筛选按钮', 'Could not find the alarm-filter button'));
      filter.click();

      try {
        await waitForValue(() => isAbnormalJumpTargetReady(), attempt === 0 ? 9000 : 8000, 100);
        return;
      } catch (error) {
        lastError = error;
        // 极端情况下首个筛选请求仍会被前一个列表请求覆盖。等加载层结束后再点
        // 一次“异常：N”，让站点自己的筛选刷新逻辑重新请求一次。
        await waitForDeviceTableSettled(10000);
      }
    }
    throw lastError || new Error(tr('异常列表刷新未完成', 'The alarm list did not finish refreshing'));
  }

  function readPendingJump() {
    try {
      return window.sessionStorage.getItem(JUMP_PENDING_KEY) === '1';
    } catch {
      return false;
    }
  }

  function writePendingJump(pending) {
    try {
      if (pending) window.sessionStorage.setItem(JUMP_PENDING_KEY, '1');
      else window.sessionStorage.removeItem(JUMP_PENDING_KEY);
    } catch {
      // The current page can still perform the jump without session storage.
    }
  }

  function setJumpButtonState(state, hint) {
    if (!widgetShadow) return;
    const button = widgetShadow.getElementById('abnormalJump');
    const hintElement = widgetShadow.getElementById('abnormalJumpHint');
    if (!button || !hintElement) return;

    button.dataset.state = state;
    button.disabled = state === 'busy';
    button.setAttribute('aria-busy', String(state === 'busy'));
    hintElement.textContent = hint;
  }

  function scheduleJumpButtonReset(delayMs = 1800) {
    if (jumpStateTimer) window.clearTimeout(jumpStateTimer);
    jumpStateTimer = window.setTimeout(() => {
      jumpStateTimer = null;
      setJumpButtonState('idle', tr('一键跳转并刷新'));
    }, delayMs);
  }

  async function performAbnormalJump() {
    if (!FEATURE_FLAGS.abnormalJump || jumpInProgress) return;
    jumpInProgress = true;
    if (jumpStateTimer) {
      window.clearTimeout(jumpStateTimer);
      jumpStateTimer = null;
    }
    setJumpButtonState('busy', tr('正在切换并刷新…'));

    try {
      // 导航到真实设备页后，再对页面控件执行原生 click()，确保走站点自己的
      // 切换和请求逻辑，而不是只改脚本内部状态或视觉样式。
      const controls = await waitForValue(() => {
        const tab = findVisibleAllDevicesTab();
        const filter = findVisibleAbnormalFilter();
        return tab && filter ? { tab, filter } : null;
      }, 15000);

      controls.tab.click();
      await waitForDeviceTableSettled(15000);
      await clickAbnormalFilterAndWait();

      writePendingJump(false);
      setJumpButtonState('success', tr('已进入并刷新'));
      scheduleJumpButtonReset(2200);
    } catch (error) {
      writePendingJump(false);
      setJumpButtonState('error', tr('跳转失败，点击重试'));
      scheduleJumpButtonReset(4200);
    } finally {
      jumpInProgress = false;
    }
  }

  function isDeviceListPage() {
    if (location.pathname !== DEVICE_LIST_PATH) return false;
    const type = new URLSearchParams(location.search).get('type');
    return !type || type === 'list';
  }

  function captureNavigationContext() {
    try {
      const current = new URLSearchParams(location.search);
      let saved = {};
      try { saved = JSON.parse(sessionStorage.getItem(NAV_CONTEXT_KEY) || '{}') || {}; }
      catch { saved = {}; }

      for (const key of AUTH_QUERY_KEYS) {
        const value = current.get(key);
        if (value) saved[key] = value;
      }
      if (Object.keys(saved).length) sessionStorage.setItem(NAV_CONTEXT_KEY, JSON.stringify(saved));
    } catch {
      // 某些内嵌环境禁止 sessionStorage；外层路由仍可重新提供鉴权参数。
    }
  }

  function readNavigationContext() {
    try {
      const value = JSON.parse(sessionStorage.getItem(NAV_CONTEXT_KEY) || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch {
      return {};
    }
  }

  function buildDeviceListUrl() {
    const url = new URL(location.href);
    url.pathname = DEVICE_LIST_PATH;
    url.searchParams.set('type', 'list');
    for (const key of ['id', 'sn', 'deviceId', 'deviceSn']) url.searchParams.delete(key);

    // SPA 切换模块后内嵌页地址可能不再携带 token。合并首次加载时保存的鉴权
    // 参数，避免直接改成 /visionpush 后进入没有数据的半成品页面。
    const saved = readNavigationContext();
    for (const key of AUTH_QUERY_KEYS) {
      if (!url.searchParams.get(key) && saved[key]) url.searchParams.set(key, saved[key]);
    }
    url.hash = '';
    return url.href;
  }

  function isInsideWorkspaceShell() {
    try {
      if (window.top === window) return false;
      const ancestors = location.ancestorOrigins ? [...location.ancestorOrigins] : [];
      if (!ancestors.length) return true;
      return ancestors.some(origin => origin === WORKSPACE_SHELL_ORIGIN);
    } catch {
      return true;
    }
  }

  function probeWorkspaceShellBridge(timeout = 1200) {
    if (!isInsideWorkspaceShell()) return Promise.resolve(false);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(ok);
      };
      const onMessage = (event) => {
        if (event.origin !== WORKSPACE_SHELL_ORIGIN) return;
        if (!event.data || event.data.type !== WORKSPACE_BRIDGE_PONG) return;
        finish(Boolean(event.data.ok));
      };
      const timer = window.setTimeout(() => finish(false), timeout);

      window.addEventListener('message', onMessage);
      try {
        window.top.postMessage({ type: WORKSPACE_BRIDGE_PING }, WORKSPACE_SHELL_ORIGIN);
      } catch {
        finish(false);
      }
    });
  }

  function requestWorkspaceMenuNavigation() {
    if (!isInsideWorkspaceShell()) return Promise.resolve(false);

    return new Promise((resolve) => {
      let settled = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', onMessage);
        resolve(ok);
      };
      const onMessage = (event) => {
        if (event.origin !== WORKSPACE_SHELL_ORIGIN) return;
        if (!event.data || event.data.type !== NAVIGATE_ABNORMAL_ACK) return;
        finish(Boolean(event.data.ok));
      };
      const timer = window.setTimeout(() => finish(false), 2500);

      window.addEventListener('message', onMessage);
      try {
        window.top.postMessage({ type: NAVIGATE_ABNORMAL_REQUEST }, WORKSPACE_SHELL_ORIGIN);
      } catch {
        finish(false);
      }
    });
  }

  function postWorkspaceMenuUpdate(targetUrl) {
    try {
      // 外层工作台自身监听 window.message，并把 update_menu 交给站点原生菜单
      // 路由处理。这样由工作台切换设备 iframe，既保持外壳不刷新，也不依赖
      // 篡改猴是否在外层域名执行。
      window.top.postMessage({
        type: WORKSPACE_UPDATE_MENU,
        data: {
          path: targetUrl,
          query: {}
        }
      }, WORKSPACE_SHELL_ORIGIN);
      return true;
    } catch {
      return false;
    }
  }

  async function navigateToDeviceListRoute() {
    writePendingJump(true);
    setJumpButtonState('busy', tr('正在切换到推料机列表…'));

    const targetUrl = buildDeviceListUrl();

    // 直接在浏览器打开业务页时没有外层工作台，只能让当前业务页进入列表。
    if (!isInsideWorkspaceShell()) {
      location.assign(targetUrl);
      return;
    }

    if (!postWorkspaceMenuUpdate(targetUrl)) {
      writePendingJump(false);
      setJumpButtonState('error', tr('无法切换设备菜单，请重试'));
      return;
    }

    setJumpButtonState('busy', tr('正在刷新设备列表…'));

    // 正常情况下，外层工作台收到 update_menu 后会立即切换到“推料机”并重载
    // 业务 iframe；新 iframe 读取 pendingJump 后继续点击“所有设备 -> 异常：N”。
    // 若外层事件没有生效，则只让业务 iframe 进入列表，绝不刷新整个工作台。
    window.setTimeout(() => {
      if (!document.documentElement || !document.documentElement.isConnected) return;
      if (isDeviceListPage()) {
        performAbnormalJump();
        return;
      }
      location.assign(targetUrl);
    }, 1500);
  }

  function requestAbnormalJump() {
    if (!FEATURE_FLAGS.abnormalJump || jumpInProgress) return;
    captureNavigationContext();

    // 设备详情页也使用 /visionpush 路径。只带 type=detail 或不属于列表页时，
    // 都必须先回到真正的列表路由，不能原地等待不存在的筛选控件。
    if (!isDeviceListPage()) {
      navigateToDeviceListRoute();
      return;
    }

    writePendingJump(true);
    performAbnormalJump();
  }

  function visibleRecordTotal() {
    if (!document.body) return null;

    // 英文分页文本会与后面的跳页输入框被压成同一段文本，例如
    // "Total 1778 record 12345178 Go to"。优先读取分页总数节点，
    // 避免把跳页框中的数字误认为记录总数。
    const pagerTotal = document.querySelector('.vxe-pager--total');
    if (pagerTotal) {
      const total = parseInteger(compactText(pagerTotal));
      if (total !== null) return total;
    }

    const text = String(document.body.innerText || '').replace(/\s+/g, ' ');
    const matches = [
      ...text.matchAll(/共\s*([\d,]+)\s*条记录/g),
      ...text.matchAll(/(?:total|insgesamt|totaal|résultats?|risultati|resultados|einträge|enregistrements|resultaten|registros|registri|rekord|poster|tietueet|записей)[^\d]{0,12}([\d,]+)/gi),
      ...text.matchAll(/([\d,]+)\s*(?:records?|entries|einträge|enregistrements|resultaten|registros|registri|rekord|poster|tietueet|записей)/gi)
    ].sort((left, right) => left.index - right.index);
    return matches.length ? parseInteger(matches[matches.length - 1][1]) : null;
  }

  function visibleDeviceRows() {
    const rows = [];
    for (const row of document.querySelectorAll('tr[rowid]')) {
      const rowid = normalizeSn(row.getAttribute('rowid'));
      if (!isLikelySn(rowid)) continue;
      for (const cell of row.querySelectorAll('td')) {
        if (cellSnFor(cell) === rowid) {
          rows.push(row);
          break;
        }
      }
    }
    return rows;
  }

  function detectAbnormalFilterFromPage() {
    const filter = findVisibleAbnormalFilter();
    if (!filter) return false;

    const abnormalCount = parseInteger(compactText(filter));
    const total = visibleRecordTotal();
    if (!abnormalCount || total !== abnormalCount) return false;

    // “异常：N”本身没有持续选中的样式，因此用当前结果集共同判断：
    // 总数等于异常数，且当前可见设备行全部属于异常状态。
    const rows = visibleDeviceRows();
    return rows.length > 0 && rows.every(rowLooksAbnormal);
  }

  function isAbnormalFilterAction(action) {
    return Boolean(action && isAbnormalFilterText(compactText(action)));
  }

  function isDeviceManageAction(action) {
    return Boolean(action && nativeTextMatches(compactText(action), NATIVE_LABELS.deviceManagement));
  }

  function rowLooksAbnormal(row) {
    return Boolean(row && isAbnormalStatusText(String(row.innerText || row.textContent || '')));
  }

  function findDeviceRowBySn(sn) {
    const normalized = normalizeSn(sn);
    for (const row of document.querySelectorAll('tr[rowid]')) {
      if (normalizeSn(row.getAttribute('rowid')) !== normalized) continue;
      for (const cell of row.querySelectorAll('td')) {
        if (cellSnFor(cell) === normalized) return row;
      }
    }
    return null;
  }

  function readDeviceColumn(row, headerText) {
    if (!row || !headerText) return '';
    const headers = document.querySelectorAll(
      'th[colid], .vxe-header--column[colid], th, [role="columnheader"]'
    );
    let header = null;
    for (const candidate of headers) {
      if (nativeTextIncludes(compactText(candidate), nativeAliasesFor(headerText))) {
        header = candidate;
        break;
      }
    }
    if (!header) return '';

    const colid = header.getAttribute('colid');
    if (colid) {
      for (const cell of row.querySelectorAll('td')) {
        if (cell.getAttribute('colid') === colid) {
          return normalizeSummaryText(cell.innerText || cell.textContent || '');
        }
      }
    }

    const index = Number(header.cellIndex);
    if (Number.isInteger(index) && row.cells[index]) {
      return normalizeSummaryText(row.cells[index].innerText || row.cells[index].textContent || '');
    }
    return '';
  }

  function rememberDeviceMapClick(sn, deviceRow) {
    const previous = mapSummaries[sn];
    // 即使地图摘要关闭，也保留 SN 上下文，避免影响网络延迟等其他详情功能。
    const country = FEATURE_FLAGS.mapSummary
      ? (readDeviceColumn(deviceRow, 'country') || (previous && previous.country) || '')
      : '';
    pendingMapSummary = {
      sn,
      country,
      clickedAt: new Date().toISOString()
    };
    gm.set(KEYS.pendingMapSummary, pendingMapSummary);
  }

  function readMapShowElement() {
    return document.querySelector('.map-show');
  }

  function readMapName(mapShow) {
    if (!mapShow) return '';
    const scopes = [
      mapShow.parentElement,
      mapShow.closest('section, .el-card, .arco-card, .map-section, .detail-section'),
      document
    ].filter(Boolean);

    for (const scope of scopes) {
      let title = null;
      for (const candidate of scope.querySelectorAll('.item-title')) {
        if (nativeTextIncludes(compactText(candidate), NATIVE_LABELS.mapName)) {
          title = candidate;
          break;
        }
      }
      if (!title) continue;

      let value = title.nextElementSibling;
      while (value && !value.classList.contains('item-text') && value !== mapShow) {
        value = value.nextElementSibling;
      }
      if (value && value.classList.contains('item-text')) {
        const text = normalizeSummaryText(value.innerText || value.textContent || '');
        if (text) return text;
      }

      const parent = title.parentElement;
      const fallback = parent && parent.querySelector('.item-text');
      if (fallback) {
        const text = normalizeSummaryText(fallback.innerText || fallback.textContent || '');
        if (text) return text;
      }
    }
    return '';
  }

  function readActiveStepNumber() {
    const node = document.querySelector('.step-item.active .step-order');
    return normalizeMapNodeNumber(node && (node.innerText || node.textContent || ''));
  }

  function isRemoteControlTabActive() {
    const tabs = [...document.querySelectorAll('.tab-item')]
      .filter(element => element.getClientRects().length);
    if (tabs.length === 0) return mapShowIsVisible(readMapShowElement());
    return tabs.some(element =>
      element.classList.contains('active') && nativeTextMatches(compactText(element), NATIVE_LABELS.remoteControl)
    );
  }

  function readDetailSnFromLocation() {
    try {
      const params = new URLSearchParams(location.search);
      for (const key of ['sn', 'deviceSn', 'deviceSN', 'serialNumber']) {
        const sn = normalizeSn(params.get(key));
        if (isLikelySn(sn)) return sn;
      }
    } catch {
      // URL parsing is optional; the pending click still identifies the detail.
    }
    return '';
  }

  function pendingMapSummaryIsFresh() {
    if (!pendingMapSummary) return false;
    const clickedAt = Date.parse(pendingMapSummary.clickedAt);
    return Number.isFinite(clickedAt) && Date.now() - clickedAt <= PENDING_MAP_MAX_AGE;
  }

  function resolveDetailMapContext() {
    const urlSn = readDetailSnFromLocation();

    // 列表页与详情 iframe 是不同文档。除 GM_addValueChangeListener 外，再同步
    // 读取一次共享值，确保详情 iframe 比点击事件晚加载时也能拿到国家信息。
    pendingMapSummary = normalizePendingMapSummary(
      gm.get(KEYS.pendingMapSummary, pendingMapSummary)
    );
    mapSummaries = normalizeMapSummaries(gm.get(KEYS.mapSummaries, mapSummaries));

    const pending = pendingMapSummaryIsFresh() ? pendingMapSummary : null;
    if (urlSn && detailMapSn && detailMapSn !== urlSn) detailMapSn = '';
    if (!detailMapSn) {
      if (urlSn) {
        detailMapSn = urlSn;
      } else if (pending) {
        detailMapSn = pending.sn;
      }
    }
    if (!detailMapSn) return null;

    const saved = mapSummaries[detailMapSn];
    const currentRow = findDeviceRowBySn(detailMapSn);
    const rowCountry = readDeviceColumn(currentRow, 'country');
    const country = (pending && pending.sn === detailMapSn
      ? (pending.country || (saved && saved.country) || '')
      : ((saved && saved.country) || '')) || rowCountry;
    return { sn: detailMapSn, country };
  }

  function persistMapSummary(sn, country, mapName, nodeNumber) {
    const previous = mapSummaries[sn];
    if (
      previous &&
      previous.country === country &&
      previous.mapName === mapName &&
      previous.nodeNumber === nodeNumber
    ) {
      return;
    }

    const now = new Date().toISOString();
    mapSummaries[sn] = {
      country,
      mapName,
      nodeNumber,
      firstAt: previous && previous.firstAt ? previous.firstAt : now,
      lastAt: now
    };
    gm.set(KEYS.mapSummaries, mapSummaries);
  }

  function mapSummaryFallbackHost() {
    return document.querySelector('.wrap > .top') ||
      document.querySelector('.page-wrap') ||
      document.body;
  }

  function mapShowIsVisible(mapShow) {
    if (!mapShow || !mapShow.isConnected || !mapShow.getClientRects().length) return false;
    const style = window.getComputedStyle(mapShow);
    return style.display !== 'none' && style.visibility !== 'hidden';
  }

  function attachMapSummary(summary, mapShow) {
    const inline = Boolean(mapShow && mapShowIsVisible(mapShow));
    summary.classList.toggle('sveav-map-summary-fallback', !inline);

    if (inline) {
      if (
        summary.parentElement !== mapShow.parentElement ||
        summary.previousElementSibling !== mapShow
      ) {
        mapShow.insertAdjacentElement('afterend', summary);
      }
      return true;
    }

    // 远程控制内的手动模式会卸载或隐藏“显示地图”所在区域。
    // 此时把摘要移到详情页顶部；任务管理、路径管理等标签由调用方直接隐藏。
    const host = mapSummaryFallbackHost();
    if (!host) return false;
    const tabWrap = host.classList.contains('top')
      ? [...host.children].find(child => child.classList && child.classList.contains('tab-wrap'))
      : null;
    if (
      summary.parentElement !== host ||
      summary.nextElementSibling !== (tabWrap || null)
    ) {
      host.insertBefore(summary, tabWrap || null);
    }
    return true;
  }

  function renderMapSummary(summary, mapName, nodeNumber, country) {
    const signature = `${mapName}\u0000${nodeNumber}\u0000${country}`;
    if (summary.dataset.sveavSummarySignature === signature) return;

    const locationPart = document.createElement('strong');
    locationPart.textContent = tr(
      `地图名称：${mapName}｜节点：${nodeNumber} —`,
      `Map name: ${mapName} | Node: ${nodeNumber} —`
    );
    const countryPart = document.createElement('strong');
    countryPart.textContent = tr(`所在国家：${country}`, `Country: ${country}`);
    summary.replaceChildren(locationPart, countryPart);
    summary.dataset.sveavSummarySignature = signature;
  }

  function updateMapSummaryDisplay() {
    if (!FEATURE_FLAGS.mapSummary) {
      document.querySelectorAll('.sveav-map-summary').forEach(element => element.remove());
      return;
    }
    const context = resolveDetailMapContext();
    let summary = document.querySelector('.sveav-map-summary');

    // The summary belongs only to the remote-control tab. It must disappear
    // while task/path/parameter/settings tabs are active and return on switch back.
    if (!isRemoteControlTabActive()) {
      if (summary) summary.hidden = true;
      return;
    }

    if (!context) {
      if (summary) summary.hidden = true;
      return;
    }

    const saved = mapSummaries[context.sn] || {};
    const mapShow = readMapShowElement();
    const liveMapName = readMapName(mapShow);
    const liveNodeNumber = readActiveStepNumber();
    const country = normalizeSummaryText(context.country || saved.country || '');
    const mapName = normalizeSummaryText(liveMapName || saved.mapName || '');
    const nodeNumber = normalizeMapNodeNumber(liveNodeNumber || saved.nodeNumber || '');

    // 远程控制内切换手动模式时，页面会短暂清空地图名称和当前节点；
    // 优先采用实时值，缺失的字段回退到该 SN 上次保存的摘要，不能因此隐藏。
    if (!country || !mapName || !nodeNumber) {
      if (summary) summary.hidden = true;
      return;
    }

    if (!summary) {
      summary = document.createElement('span');
      summary.className = 'sveav-map-summary';
    }

    renderMapSummary(summary, mapName, nodeNumber, country);
    if (!attachMapSummary(summary, mapShow)) {
      summary.hidden = true;
      return;
    }
    summary.hidden = false;

    // 只有实时字段齐全时才刷新持久化记录，避免页面切换期间的空白值覆盖旧数据。
    if (liveMapName && liveNodeNumber) {
      persistMapSummary(context.sn, country, liveMapName, liveNodeNumber);
    }
  }


  function currentNetworkLatencySn() {
    const urlSn = readDetailSnFromLocation();
    if (urlSn) return urlSn;

    pendingMapSummary = normalizePendingMapSummary(
      gm.get(KEYS.pendingMapSummary, pendingMapSummary)
    );
    if (pendingMapSummaryIsFresh() && pendingMapSummary.sn) return pendingMapSummary.sn;
    return detailMapSn || '';
  }

  function readCurrentNetworkLatency() {
    if (!document.body) return '';
    // 真实页面文案是“当前车机端网络延迟: 177”。优先读取可见的延迟卡片，
    // 再从页面文本兜底；限定“车机端”前缀，避免命中脚本自己的“网络延迟：--”。
    const candidates = [];
    document.querySelectorAll('.delay-wrap, .delay-text').forEach(element => {
      if (!element.getClientRects().length) return;
      candidates.push(String(element.innerText || element.textContent || ''));
    });
    candidates.push(String(document.body.innerText || ''));

    const pattern = /(?:当前车机端网络延迟|车机端网络延迟)\s*[:：]\s*(\d+(?:\.\d+)?)/;
    for (const text of candidates) {
      const match = text.match(pattern);
      if (match) return match[1];
    }
    return '';
  }

  function extractNetworkLatencyFromPayload(payload) {
    const queue = [{ value: payload, depth: 0 }];
    const seen = new Set();

    while (queue.length > 0) {
      const { value, depth } = queue.shift();
      if (!value || typeof value !== 'object' || depth > 8 || seen.has(value)) continue;
      seen.add(value);

      if (Object.prototype.hasOwnProperty.call(value, 'localNetworkDelay')) {
        const latency = normalizeNetworkLatencyValue(value.localNetworkDelay);
        if (latency) return latency;
      }

      for (const child of Object.values(value)) {
        if (child && typeof child === 'object') queue.push({ value: child, depth: depth + 1 });
      }
    }
    return '';
  }

  function ensureNetworkLatencyFromApi(sn) {
    const normalizedSn = normalizeSn(sn);
    if (!isLikelySn(normalizedSn)) return null;

    const previous = networkLatencyStates.get(normalizedSn);
    if (previous && previous.promise) return previous.promise;
    // 按请求发起时间做去重。若按响应完成时间计算，真实接口稍慢时下一次
    // 5 秒定时器可能差几毫秒被跳过，最终变成约 10 秒才刷新一次。
    const requestedAt = Date.now();
    if (
      previous &&
      previous.requestedAt &&
      requestedAt - previous.requestedAt < NETWORK_LATENCY_REFRESH_MS - 1000
    ) {
      return null;
    }

    const state = {
      value: previous ? previous.value : '',
      fetchedAt: previous ? previous.fetchedAt : 0,
      requestedAt,
      error: '',
      promise: null
    };
    networkLatencyStates.set(normalizedSn, state);

    state.promise = (async () => {
      try {
        const token = readSessionToken();
        if (!token) throw new Error(tr('未找到登录凭证', 'Login credentials not found; please sign in again'));
        const language = readSessionLanguage();
        const response = await fetch(`${APP_ORIGIN}${DEVICE_INFO_API_PATH}`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json;charset=UTF-8',
            Authorization: token,
            language,
            'Accept-Language': language,
            'x-platform-header': PLATFORM_HEADER_VALUE
          },
          body: JSON.stringify({ deviceSn: normalizedSn })
        });
        if (!response.ok) throw new Error(tr(`接口返回 ${response.status}`, `API returned ${response.status}`));

        const payload = await response.json();
        const latency = extractNetworkLatencyFromPayload(payload);
        if (!latency) throw new Error(tr('详情接口未返回网络延迟', 'The detail API did not return network latency'));
        state.value = latency;
        rememberNetworkLatency(normalizedSn, latency);
      } catch (error) {
        state.error = normalizeSummaryText(error && error.message ? error.message : error) || tr('读取失败', 'Load failed');
      } finally {
        state.fetchedAt = Date.now();
        state.promise = null;
        scheduleApply();
      }
    })();

    return state.promise;
  }

  function rememberNetworkLatency(sn, value) {
    const normalizedSn = normalizeSn(sn);
    const latency = normalizeNetworkLatencyValue(value);
    if (!isLikelySn(normalizedSn) || !latency) return;
    const previous = networkLatencies[normalizedSn];
    if (previous && previous.value === latency) return;

    networkLatencies[normalizedSn] = {
      value: latency,
      updatedAt: new Date().toISOString()
    };

    // 只保留最近读取过的 200 台设备，防止长期使用后无限增长。
    const trimmed = Object.entries(networkLatencies)
      .sort((a, b) => (Date.parse(b[1].updatedAt) || 0) - (Date.parse(a[1].updatedAt) || 0))
      .slice(0, 200);
    networkLatencies = Object.fromEntries(trimmed);
    gm.set(KEYS.networkLatencies, networkLatencies);
  }

  function applyNetworkLatencyTone(element, value) {
    const numeric = Number(value);
    const hasValue = Number.isFinite(numeric);
    element.classList.toggle('sveav-latency-green', hasValue && numeric < 100);
    element.classList.toggle('sveav-latency-yellow', hasValue && numeric >= 100 && numeric <= 200);
    element.classList.toggle('sveav-latency-red', hasValue && numeric > 200);
  }

  function findDeviceEscapeActionTitle() {
    return [...document.querySelectorAll('.action-title')].find(element =>
      nativeTextStartsWith(compactText(element), NATIVE_LABELS.deviceEscape)
    ) || null;
  }

  function findDeviceHighSpeedButton() {
    return [...document.querySelectorAll('button')].find(button =>
      button.getClientRects().length > 0 &&
      nativeTextStartsWith(compactText(button), NATIVE_LABELS.highSpeed)
    ) || null;
  }

  function updateNetworkLatencyDisplay() {
    if (!FEATURE_FLAGS.networkLatency) {
      document.querySelectorAll('.sveav-network-latency').forEach(element => element.remove());
      return;
    }
    if (!isRemoteControlTabActive()) {
      document.querySelectorAll('.sveav-network-latency').forEach(element => element.remove());
      return;
    }

    const actionTitle = findDeviceEscapeActionTitle();
    if (!actionTitle) {
      document.querySelectorAll('.sveav-network-latency').forEach(element => element.remove());
      return;
    }

    const liveLatency = readCurrentNetworkLatency();
    const currentSn = currentNetworkLatencySn();
    if (liveLatency && isLikelySn(currentSn)) {
      lastNetworkLatency = { sn: currentSn, value: liveLatency };
      rememberNetworkLatency(currentSn, liveLatency);
    }

    if (isLikelySn(currentSn)) ensureNetworkLatencyFromApi(currentSn);

    const cached = isLikelySn(currentSn) ? networkLatencies[currentSn] : null;
    const memoryValue = lastNetworkLatency.sn === currentSn ? lastNetworkLatency.value : '';
    const apiState = isLikelySn(currentSn) ? networkLatencyStates.get(currentSn) : null;
    // A live value is best. Next prefer the freshly fetched API value over the
    // old in-memory capture, otherwise a stale value can mask the 5s refresh.
    const displayValue = liveLatency
      || (apiState && apiState.value)
      || memoryValue
      || (cached && cached.value)
      || '';

    const statusButton = [...actionTitle.querySelectorAll('button')].find(button =>
      nativeTextMatches(compactText(button), NATIVE_LABELS.enabledState)
      || nativeTextMatches(compactText(button), NATIVE_LABELS.disabledState)
    ) || null;

    document.querySelectorAll('.sveav-network-latency').forEach(element => {
      if (element.parentElement !== actionTitle) element.remove();
    });

    let latency = actionTitle.querySelector(':scope > .sveav-network-latency');
    if (!latency) {
      latency = document.createElement('span');
      latency.className = 'sveav-network-latency';

      const label = document.createElement('span');
      label.className = 'sveav-network-latency-label';
      label.textContent = tr('网络延迟：');

      const value = document.createElement('strong');
      value.className = 'sveav-network-latency-value';

      latency.append(label, value);
    }

    // Put it immediately after the “已开启/已关闭” button.
    const anchor = statusButton || actionTitle.lastElementChild;
    if (latency.parentElement !== actionTitle || latency.previousElementSibling !== anchor) {
      if (anchor && anchor !== latency) anchor.insertAdjacentElement('afterend', latency);
      else actionTitle.append(latency);
    }

    latency.classList.remove('sveav-network-latency-empty');
    applyNetworkLatencyTone(latency, displayValue);
    latency.title = displayValue
      ? tr('从设备详情接口实时读取车机端网络延迟，每 5 秒刷新', 'Live vehicle network latency from the device API, refreshed every 5 seconds')
      : (apiState && apiState.error
        ? tr(`网络延迟暂时读取失败：${apiState.error}`, `Network latency is temporarily unavailable: ${apiState.error}`)
        : tr('正在从设备详情接口读取网络延迟', 'Reading network latency from the device API'));

    const value = latency.querySelector('.sveav-network-latency-value');
    const nextValue = displayValue ? `${displayValue} ms` : '--';
    if (value && value.textContent !== nextValue) value.textContent = nextValue;
    if (!displayValue) latency.classList.add('sveav-network-latency-empty');
  }

  function findVideoMetricsEmergencyButton() {
    const candidates = [
      ...document.querySelectorAll('.part-camera .btn-wrap button'),
      ...document.querySelectorAll('.part-camera .footer button'),
      ...document.querySelectorAll('.btn-wrap button'),
    ];
    return candidates.find(button =>
      button.getClientRects().length > 0 && nativeTextMatches(compactText(button), NATIVE_LABELS.emergencyStop)
    ) || null;
  }

  function findLiveVideoImage() {
    const candidates = [...new Set([
      ...document.querySelectorAll('.part-camera img.video-img'),
      ...document.querySelectorAll('.camera-wrap img.video-img'),
    ])].filter(image => image.getClientRects().length > 0);
    if (candidates.length < 2) return candidates[0] || null;
    return candidates.sort((left, right) => {
      const leftRect = left.getBoundingClientRect();
      const rightRect = right.getBoundingClientRect();
      return (rightRect.width * rightRect.height) - (leftRect.width * leftRect.height);
    })[0];
  }

  function stopVideoMetricsSampling() {
    if (videoMetricsObserver) videoMetricsObserver.disconnect();
    videoMetricsObserver = null;
    videoMetricsImage = null;
    videoMetricsFrameTimes = [];
    videoMetricsLastFrameAt = 0;
    videoMetricsLastFrameSrc = '';
    videoMetricsLastGapMs = 0;
  }

  function removeVideoMetricsDisplay() {
    document.querySelectorAll('#sveav-video-metrics, .sveav-video-metrics')
      .forEach(panel => panel.remove());
    stopVideoMetricsSampling();
  }

  function findCurrentCoordinateElement(footer) {
    if (!footer) return null;
    return [...footer.querySelectorAll('div')].find(element => {
      const text = compactText(element);
      return nativeTextStartsWith(text, NATIVE_LABELS.currentCoordinate) && text.length <= 60;
    }) || null;
  }

  function setVideoMetricsStyle(panel, property, value) {
    if (panel.style[property] !== value) panel.style[property] = value;
  }

  function findVideoMetricsHost(button) {
    // `.left.flex16` is the existing positioned container that scrolls together
    // with the camera controls. Putting the panel inside it makes both elements
    // move in the same native scroll frame, so no scroll chasing is needed.
    return button.closest('.part-camera .left.flex16')
      || button.closest('.left.flex16')
      || button.closest('.part-camera')
      || button.closest('.footer')
      || document.body;
  }

  function positionVideoMetricsPanel(panel, button) {
    const footer = button.closest('.part-camera .footer') || button.closest('.footer');
    const host = findVideoMetricsHost(button);
    if (!footer || !host || !button.getClientRects().length || !panel.getClientRects().length) return;

    if (window.getComputedStyle(host).position === 'static') {
      host.style.position = 'relative';
    }

    const buttonRect = button.getBoundingClientRect();
    const hostRect = host.getBoundingClientRect();
    const coordinate = findCurrentCoordinateElement(footer);
    const coordinateRect = coordinate ? coordinate.getBoundingClientRect() : null;
    const rightBoundary = Math.min(
      hostRect.right - 8,
      coordinateRect && coordinateRect.width ? coordinateRect.left - 8 : Number.POSITIVE_INFINITY
    );
    const left = Math.round(Math.max(0, buttonRect.right - hostRect.left + 8));
    const availableWidth = Math.max(220, rightBoundary - hostRect.left - left);
    const panelHeight = panel.offsetHeight || 26;
    const top = Math.round(Math.max(0, buttonRect.top - hostRect.top + (buttonRect.height - panelHeight) / 2));

    // The panel is absolute inside the same positioned container as the camera
    // footer. Its coordinates describe the container-relative layout, not the
    // viewport, so browser scrolling moves both elements synchronously.
    setVideoMetricsStyle(panel, 'maxWidth', `${Math.min(680, Math.floor(availableWidth))}px`);
    setVideoMetricsStyle(panel, 'left', `${left}px`);
    setVideoMetricsStyle(panel, 'top', `${top}px`);
    if (panel.hasAttribute('data-sveav-position-locked')) {
      panel.removeAttribute('data-sveav-position-locked');
    }
  }

  function repositionVideoMetricsPanelNow() {
    if (!FEATURE_FLAGS.videoMetrics || !isRemoteControlTabActive()) return;
    const panel = document.getElementById('sveav-video-metrics');
    const button = findVideoMetricsEmergencyButton();
    if (panel && button) positionVideoMetricsPanel(panel, button);
  }

  function ensureVideoMetricsPanel(button) {
    let panel = document.getElementById('sveav-video-metrics');
    if (!panel) {
      panel = document.createElement('span');
      panel.id = 'sveav-video-metrics';
      panel.className = 'sveav-video-metrics';
      panel.setAttribute('role', 'status');
      panel.setAttribute('aria-live', 'polite');
      panel.innerHTML = ''
        + `<span class="sveav-video-metrics-status" data-state="waiting" data-field="status">${tr('接收中断')}</span>`
        + `<span class="sveav-video-metrics-item">${tr('帧率')} <strong class="sveav-video-metrics-value" data-field="fps">--</strong></span>`
        + `<span class="sveav-video-metrics-item">${tr('到帧间隔')} <strong class="sveav-video-metrics-value" data-field="gap">--</strong></span>`;
    }

    document.querySelectorAll('.sveav-video-metrics').forEach(candidate => {
      if (candidate !== panel) candidate.remove();
    });

    // Keep the indicator out of Vue-managed `.btn-wrap` (which also owns the
    // native “当前坐标” block). The page's positioned left column is stable and
    // scrolls with the emergency-stop button.
    const host = findVideoMetricsHost(button);
    if (panel.parentElement !== host) host.appendChild(panel);
    positionVideoMetricsPanel(panel, button);
    return panel;
  }

  function recordVideoMetricsFrame(image) {
    const src = image.getAttribute('src') || image.currentSrc || image.src || '';
    if (!src || src === videoMetricsLastFrameSrc) return;

    const now = Date.now();
    if (videoMetricsLastFrameAt) {
      videoMetricsLastGapMs = Math.max(0, now - videoMetricsLastFrameAt);
    }
    videoMetricsLastFrameAt = now;
    videoMetricsLastFrameSrc = src;
    videoMetricsFrameTimes.push(now);
    videoMetricsFrameTimes = videoMetricsFrameTimes.filter(time => now - time <= VIDEO_METRICS_SAMPLE_MS);
    updateVideoMetricsPanel();
  }

  function installVideoMetricsObserver(image) {
    if (videoMetricsImage === image && videoMetricsObserver) return;
    stopVideoMetricsSampling();
    videoMetricsImage = image;
    videoMetricsObserver = new MutationObserver(records => {
      if (!FEATURE_FLAGS.videoMetrics || !isRemoteControlTabActive()) {
        removeVideoMetricsDisplay();
        return;
      }
      if (records.some(record => record.type === 'attributes' && record.attributeName === 'src')) {
        recordVideoMetricsFrame(image);
      }
    });
    videoMetricsObserver.observe(image, { attributes: true, attributeFilter: ['src'] });
    recordVideoMetricsFrame(image);
  }

  function updateVideoMetricsPanel() {
    const panel = document.getElementById('sveav-video-metrics');
    if (!panel) return;

    const now = Date.now();
    videoMetricsFrameTimes = videoMetricsFrameTimes.filter(time => now - time <= VIDEO_METRICS_SAMPLE_MS);
    const duration = videoMetricsFrameTimes.length > 1
      ? videoMetricsFrameTimes[videoMetricsFrameTimes.length - 1] - videoMetricsFrameTimes[0]
      : 0;
    const fps = videoMetricsFrameTimes.length > 1 && duration > 0
      ? ((videoMetricsFrameTimes.length - 1) * 1000 / duration).toFixed(1)
      : '';
    const silenceMs = videoMetricsLastFrameAt ? now - videoMetricsLastFrameAt : Infinity;

    let statusText = tr('接收中断');
    let statusState = 'waiting';
    if (videoMetricsLastFrameAt) {
      if (silenceMs > VIDEO_METRICS_STALLED_AFTER_MS) {
        statusText = tr('接收中断');
        statusState = 'stalled';
      } else if (silenceMs > VIDEO_METRICS_UNSTABLE_AFTER_MS) {
        statusText = tr('接收不稳');
        statusState = 'unstable';
      } else {
        statusText = tr('接收正常');
        statusState = 'normal';
      }
    }

    const setText = (field, text) => {
      const element = panel.querySelector('[data-field="' + field + '"]');
      if (element && element.textContent !== text) element.textContent = text;
    };
    setText('status', statusText);
    setText('fps', fps ? fps + ' FPS' : '--');
    setText('gap', videoMetricsLastGapMs ? videoMetricsLastGapMs + ' ms' : '--');

    const statusElement = panel.querySelector('[data-field="status"]');
    if (statusElement) statusElement.dataset.state = statusState;

    const fpsElement = panel.querySelector('[data-field="fps"]');
    if (fpsElement) {
      const numericFps = Number(fps);
      fpsElement.classList.toggle('sveav-video-fps-green', Number.isFinite(numericFps) && numericFps >= 4);
      fpsElement.classList.toggle('sveav-video-fps-yellow', Number.isFinite(numericFps) && numericFps >= 2 && numericFps < 4);
      fpsElement.classList.toggle('sveav-video-fps-red', Number.isFinite(numericFps) && numericFps < 2);
    }

    panel.title = tr(
      statusText + '；帧率颜色：绿色 ≥ 4 FPS，黄色 2–3.9 FPS，红色 < 2 FPS；采样窗口 5 秒',
      statusText + '; FPS colors: green ≥ 4 FPS, yellow 2–3.9 FPS, red < 2 FPS; 5-second sample window'
    );
  }

  function updateVideoMetricsDisplay() {
    if (!FEATURE_FLAGS.videoMetrics || !isRemoteControlTabActive()) {
      removeVideoMetricsDisplay();
      return;
    }

    const button = findVideoMetricsEmergencyButton();
    const image = findLiveVideoImage();
    if (!button || !image) {
      removeVideoMetricsDisplay();
      return;
    }

    ensureVideoMetricsPanel(button);
    installVideoMetricsObserver(image);
    updateVideoMetricsPanel();
  }

  function findComponentReportSwitch() {
    const holder = [...document.querySelectorAll('.switch')].find(element =>
      nativeTextStartsWith(compactText(element), NATIVE_LABELS.reportSwitch)
      && element.querySelector('button[role="switch"]')
    );
    return holder ? holder.querySelector('button[role="switch"]') : null;
  }

  function findComponentStatusToggle() {
    return document.querySelector('.item-text.component');
  }

  function findComponentLightSwitch() {
    const label = [...document.querySelectorAll('td, .item-title, .item-label, span, div')]
      .find(element => {
        if (!nativeTextMatches(compactText(element), NATIVE_LABELS.fillLightStatus)) return false;
        return ![...element.children].some(child => nativeTextMatches(compactText(child), NATIVE_LABELS.fillLightStatus));
      });
    if (!label) return null;

    const container = label.closest('tr, .arco-descriptions-item, .item, .card-content');
    return container ? container.querySelector('button[role="switch"]') : null;
  }

  function switchIsOn(switchElement) {
    return switchElement && switchElement.getAttribute('aria-checked') === 'true';
  }

  async function waitForComponentSwitch(finder, desiredValue, timeoutMs = 12000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const switchElement = finder();
      if (switchElement && switchIsOn(switchElement) === desiredValue) return switchElement;
      await new Promise(resolve => window.setTimeout(resolve, 150));
    }
    return null;
  }

  async function enableComponentReportForLight() {
    let reportSwitch = findComponentReportSwitch();
    if (!reportSwitch) throw new Error(tr('未找到元器件上报开关', 'Could not find the component-reporting switch'));
    if (switchIsOn(reportSwitch)) return;

    reportSwitch.click();
    reportSwitch = await waitForComponentSwitch(findComponentReportSwitch, true);
    if (!reportSwitch) throw new Error(tr('元器件上报开关未能开启', 'Could not enable component reporting'));
  }

  function setQuickControlButton(button, text, tone, title) {
    // The page-wide MutationObserver watches text and class changes. Only touch
    // these properties when they differ, otherwise syncing the label would
    // schedule another render and create a feedback loop.
    if (button.textContent !== text) button.textContent = text;
    if (button.title !== title) button.title = title;

    const toneClass = `sveav-device-control-${tone}`;
    if (!button.classList.contains(toneClass)) {
      button.classList.remove(
        'sveav-device-control-on',
        'sveav-device-control-off',
        'sveav-device-control-pending',
        'sveav-device-control-error'
      );
      button.classList.add(toneClass);
    }
  }

  async function ensureComponentStatusCollapsed(timeoutMs = 3000) {
    const deadline = Date.now() + timeoutMs;
    let clickedCollapse = false;
    while (Date.now() <= deadline) {
      const toggle = findComponentStatusToggle();
      if (!toggle) return true;

      const label = compactText(toggle);
    if (nativeTextIncludes(label, NATIVE_LABELS.expand)) return true;
    if (!clickedCollapse && nativeTextIncludes(label, NATIVE_LABELS.collapse)) {
        clickedCollapse = true;
        toggle.click();
      }
      await new Promise(resolve => window.setTimeout(resolve, 120));
    }

    const toggle = findComponentStatusToggle();
    return !toggle || nativeTextIncludes(compactText(toggle), NATIVE_LABELS.expand);
  }

  function syncDeviceQuickControls() {
    if (!FEATURE_FLAGS.fillLight) {
      document.querySelectorAll('.sveav-device-quick-controls').forEach(group => group.remove());
      return;
    }

    const actionTitle = findDeviceEscapeActionTitle();
    const highSpeedButton = findDeviceHighSpeedButton();
    const speedGroup = highSpeedButton?.parentElement || null;
    document.querySelectorAll('.sveav-device-quick-controls').forEach(group => {
      if (!actionTitle || !speedGroup || group.parentElement !== speedGroup || group.previousElementSibling !== highSpeedButton) {
        group.remove();
      }
    });
    if (!actionTitle || !highSpeedButton || !speedGroup) return;

    let group = speedGroup.querySelector(':scope > .sveav-device-quick-controls');
    if (!group) {
      group = document.createElement('span');
      group.className = 'sveav-device-quick-controls';
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', tr('补光灯快捷控制'));
    }

    // v1.0.45: the report shortcut is intentionally removed. Reuse the native
    // report switch in the background only when the fill-light state must be read.
    group.querySelectorAll('.sveav-device-report-control').forEach(button => button.remove());
    group.setAttribute('aria-label', tr('补光灯快捷控制'));

    let lightButton = group.querySelector('.sveav-device-light-control');
    if (!lightButton) {
      lightButton = document.createElement('button');
      lightButton.type = 'button';
      lightButton.className = 'sveav-device-control sveav-device-light-control';
      lightButton.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        void handleFillLightShortcut(lightButton);
      });
      group.append(lightButton);
    }

    // 补光灯放在“高速”右侧并紧邻高速按钮。
    if (group.parentElement !== speedGroup || group.previousElementSibling !== highSpeedButton) {
      highSpeedButton.insertAdjacentElement('afterend', group);
    }

    const reportSwitch = findComponentReportSwitch();
    const lightSwitch = findComponentLightSwitch();
    const reportOn = switchIsOn(reportSwitch);
    const lightKnown = Boolean(lightSwitch);
    const lightOn = switchIsOn(lightSwitch);

    if (lightButton.dataset.busy !== 'true') {
      const lightText = reportOn
        ? (lightKnown
          ? tr(`补光灯：${lightOn ? '开' : '关'}`, `Fill light: ${lightOn ? 'On' : 'Off'}`)
          : tr('补光灯：读取中', 'Fill light: reading…'))
        : tr('补光灯：待上报', 'Fill light: awaiting report');
      setQuickControlButton(
        lightButton,
        lightText,
        lightKnown ? (lightOn ? 'on' : 'off') : 'pending',
        reportOn
          ? (lightKnown
            ? tr(`点击${lightOn ? '关闭' : '打开'}补光灯`, `Click to turn the fill light ${lightOn ? 'off' : 'on'}`)
            : tr('正在等待补光灯状态上报', 'Waiting for fill-light status'))
          : tr('点击后先自动开启元器件状态上报，再切换补光灯；元器件状态保持折叠', 'Turns on component reporting, switches the fill light, and keeps component status collapsed')
      );
      lightButton.disabled = false;
    }
  }

  async function handleFillLightShortcut(button) {
    if (button.dataset.busy === 'true') return;
    button.dataset.busy = 'true';
    button.disabled = true;
    setQuickControlButton(button, tr('准备中…'), 'pending', tr('正在准备补光灯控制'));
    try {
      // The component panel may retain its content in the DOM while collapsed.
      // Never expand it: collapse it first, then operate the native hidden switch.
      if (!await ensureComponentStatusCollapsed()) {
        throw new Error(tr('元器件状态未能保持折叠'));
      }

      await enableComponentReportForLight();
      await ensureComponentStatusCollapsed();

      const deadline = Date.now() + 12000;
      let lightSwitch = findComponentLightSwitch();
      while (!lightSwitch && Date.now() < deadline) {
        await new Promise(resolve => window.setTimeout(resolve, 200));
        lightSwitch = findComponentLightSwitch();
      }
      if (!lightSwitch) throw new Error(tr('上报已开启，但暂未收到补光灯状态，请稍后重试'));

      const desiredValue = !switchIsOn(lightSwitch);
      setQuickControlButton(button, tr('切换中…'), 'pending', tr('正在切换补光灯'));
      lightSwitch.click();
      const updatedSwitch = await waitForComponentSwitch(findComponentLightSwitch, desiredValue);
      if (!updatedSwitch) throw new Error(tr('补光灯状态未改变'));

      await ensureComponentStatusCollapsed(1500);
      showAlarmActionToast(tr(`补光灯已${desiredValue ? '开启' : '关闭'}`, `Fill light turned ${desiredValue ? 'on' : 'off'}`));
    } catch (error) {
      console.error('[SVEAV Fill Light]', error);
      setQuickControlButton(button, tr('切换失败'), 'error', error?.message || tr('补光灯切换失败'));
      showAlarmActionToast(tr(`补光灯切换失败：${error?.message || error}`, `Failed to switch fill light: ${error?.message || error}`));
    } finally {
      try {
        await ensureComponentStatusCollapsed(1000);
      } catch {
        // Keep the quick control usable even if the panel state cannot be checked.
      }
      delete button.dataset.busy;
      button.disabled = false;
      scheduleApply();
    }
  }

  function readSessionToken() {
    const tokenKeys = ['token', 'accessToken', 'access_token'];
    try {
      const urlToken = new URLSearchParams(location.search).get('token');
      if (urlToken && urlToken.trim()) return urlToken.trim();
    } catch {
      // Fall through to browser storage.
    }
    try {
      const raw = localStorage.getItem('UOP_IFRAME_DATA');
      if (raw) {
        const parsed = JSON.parse(raw);
        for (const key of tokenKeys) {
          const value = parsed && typeof parsed[key] === 'string' ? parsed[key].trim() : '';
          if (value) return value;
        }
      }
    } catch {
      // Fall through to the legacy standalone token key.
    }

    for (const key of tokenKeys) {
      try {
        const value = localStorage.getItem(key);
        if (value && value.trim()) return value.trim();
      } catch {
        break;
      }
    }
    return '';
  }

  function readSessionLanguage() {
    const aliases = {
      zh: 'zh-CN',
      en: 'en-US',
      sv: 'sv-SE',
      pt: 'pt-BR',
      no: 'nb-NO'
    };
    try {
      const raw = localStorage.getItem('UOP_IFRAME_DATA');
      if (raw) {
        const parsed = JSON.parse(raw);
        const language = parsed && typeof parsed.lang === 'string' ? parsed.lang.trim() : '';
        if (language) return aliases[language] || language;
      }
    } catch {
      // The API accepts the default language when this value is unavailable.
    }
    return 'zh-CN';
  }

  function padDatePart(value) {
    return String(value).padStart(2, '0');
  }

  function formatLocalDate(date) {
    return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())}`;
  }

  function buildFaultRecordQueryRange(now = new Date()) {
    const start = new Date(now);
    start.setDate(start.getDate() - 30);
    start.setHours(0, 0, 0, 0);

    const end = new Date(now);
    end.setHours(23, 59, 59, 999);

    return {
      warnBeginTime: `${formatLocalDate(start)} 00:00:00`,
      warnEndTime: `${formatLocalDate(end)} 23:59:59`,
      searchBeginTime: start.getTime(),
      searchEndTime: end.getTime()
    };
  }

  function warnRecordTimestamp(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const text = normalizeSummaryText(value);
    if (!text) return 0;

    const match = text.match(
      /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/
    );
    if (match) {
      return new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]),
        Number(match[5]),
        Number(match[6])
      ).getTime();
    }

    const parsed = Date.parse(text);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function formatWarnTime(value) {
    if (value == null || value === '') return '-';
    if (typeof value === 'number' && Number.isFinite(value)) {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return '-';
      return `${formatLocalDate(date)} ${padDatePart(date.getHours())}:${padDatePart(date.getMinutes())}:${padDatePart(date.getSeconds())}`;
    }

    const text = normalizeSummaryText(value);
    if (!text) return '-';

    const match = text.match(
      /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/
    );
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]} ${match[4]}:${match[5]}:${match[6]}`;
    }
    return text;
  }

  function formatAlarmLocation(record) {
    const mapName = normalizeSummaryText(record && record.mapName);
    const sectionName = normalizeSummaryText(record && record.sectionName);
    const orderValue = record && record.sectionOrder;
    const hasOrder =
      orderValue !== undefined &&
      orderValue !== null &&
      String(orderValue).trim() !== '';
    // 接口中的 sectionOrder 是 1 基原始值。告警页前端自身会 -1 再 +1，
    // 这里直接展示接口值，绝不能再额外加 1。
    const sectionOrder = hasOrder ? String(orderValue).trim() : '';

    let location = mapName;
    if (sectionOrder) location += `${location ? '：' : ''}${sectionOrder}`;
    if (sectionName) location += `${location ? ' - ' : ''}${sectionName}`;
    return location || '-';
  }

  function selectFaultRecords(rawRecords, sn) {
    const normalizedSn = normalizeSn(sn);
    return (Array.isArray(rawRecords) ? rawRecords : [])
      .filter(record => Number(record && record.warnType) === 31)
      .slice()
      .sort((left, right) => warnRecordTimestamp(right.warnTime) - warnRecordTimestamp(left.warnTime))
      .slice(0, FAULT_RECORD_LIMIT)
      .map(record => {
        const locationMapName = normalizeSummaryText(record && record.mapName);
        const locationOrder = record && record.sectionOrder;
        const hasLocationOrder =
          locationOrder !== undefined &&
          locationOrder !== null &&
          String(locationOrder).trim() !== '';
        const locationSn = normalizeSn(record && record.deviceSn) || normalizedSn;
        const canViewLocation = Boolean(locationMapName && locationSn && hasLocationOrder);

        return {
          warnTime: formatWarnTime(record.warnTime),
          rawTime: formatWarnTime(record.warnTime),
          warnDesc: normalizeSummaryText(record.warnDesc) || '-',
          location: formatAlarmLocation(record),
          sn: normalizedSn,
          locationView: canViewLocation
            ? {
                recordId: record && record.id,
                deviceSn: locationSn,
                mapName: locationMapName,
                sectionOrder: locationOrder,
                sectionName: normalizeSummaryText(record && record.sectionName),
                deviceLocation: normalizeSummaryText(record && record.deviceLocation),
                mapSnapshotId: record && record.mapSnapshotId,
                lidarSnapshotId: record && record.lidarSnapshotId,
                startOrder: record && record.startOrder,
                smartType: record && record.smartType
              }
            : null
        };
      });
  }

  function extractFaultRecordRows(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload && payload.data)) return payload.data;
    if (Array.isArray(payload && payload.rows)) return payload.rows;
    if (payload && payload.data && Array.isArray(payload.data.data)) return payload.data.data;
    return [];
  }

  function extractRepairRecordRows(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload && payload.data)) return payload.data;
    if (Array.isArray(payload && payload.rows)) return payload.rows;
    if (Array.isArray(payload && payload.list)) return payload.list;
    if (Array.isArray(payload && payload.records)) return payload.records;

    const containers = [
      payload && payload.data,
      payload && payload.result,
      payload && payload.page
    ];
    for (const container of containers) {
      if (Array.isArray(container)) return container;
      if (!container || typeof container !== 'object') continue;
      for (const key of ['data', 'rows', 'list', 'records']) {
        if (Array.isArray(container[key])) return container[key];
      }
    }
    return [];
  }

  function repairRecordTimestamp(value) {
    if (typeof value === 'number' && Number.isFinite(value)) {
      return value > 0 && value < 1e12 ? value * 1000 : value;
    }

    const text = normalizeSummaryText(value);
    if (!text) return 0;
    if (/^\d{10,13}$/.test(text)) {
      const numeric = Number(text);
      return numeric < 1e12 ? numeric * 1000 : numeric;
    }
    return warnRecordTimestamp(text);
  }

  function formatRepairDate(value) {
    if (value == null || value === '') return '-';
    const text = normalizeSummaryText(value);
    if (!text) return '-';

    const match = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (match) {
      return `${match[1]}-${padDatePart(Number(match[2]))}-${padDatePart(Number(match[3]))}`;
    }

    let timestamp = 0;
    if (/^\d{10,13}$/.test(text)) {
      timestamp = repairRecordTimestamp(text);
    } else {
      const parsed = Date.parse(text);
      if (Number.isFinite(parsed)) timestamp = parsed;
    }
    if (!timestamp) return text;
    const date = new Date(timestamp);
    if (!Number.isFinite(date.getTime())) return text;
    return formatLocalDate(date);
  }

  function selectRepairRecords(rawRecords) {
    return (Array.isArray(rawRecords) ? rawRecords : [])
      .filter(record => record && (record.repairTime != null || record.repairTheme != null))
      .slice()
      .sort((left, right) =>
        repairRecordTimestamp(right.repairTime) - repairRecordTimestamp(left.repairTime)
      )
      .slice(0, REPAIR_RECORD_LIMIT)
      .map(record => ({
        date: formatRepairDate(record.repairTime),
        theme: normalizeSummaryText(record.repairTheme) || '-'
      }));
  }

  async function fetchDeviceRepairRecords(sn) {
    try {
      const token = readSessionToken();
      if (!token) throw new Error(tr('未找到登录凭证', 'Login credentials not found; please sign in again'));

      const language = readSessionLanguage();
      const response = await fetch(`${APP_ORIGIN}${REPAIR_RECORD_API_PATH}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: token,
          language,
          'Accept-Language': language,
          'x-platform-header': PLATFORM_HEADER_VALUE
        },
        body: JSON.stringify({
          deviceSn: sn,
          searchBeginTime: null,
          searchEndTime: null,
          pageNo: 1,
          pageSize: REPAIR_RECORD_LIMIT
        })
      });

      if (!response.ok) throw new Error(tr(`接口返回 ${response.status}`, `API returned ${response.status}`));
      const payload = await response.json();
      const rows = extractRepairRecordRows(payload);
      repairRecordStates.set(sn, {
        loading: false,
        records: selectRepairRecords(rows),
        fetchedAt: Date.now(),
        error: '',
        promise: null
      });
    } catch (error) {
      repairRecordStates.set(sn, {
        loading: false,
        records: null,
        fetchedAt: Date.now(),
        error: normalizeSummaryText(error && error.message ? error.message : error) || tr('读取失败', 'Load failed'),
        promise: null
      });
    }
    scheduleApply();
  }

  function ensureRepairRecordState(sn) {
    const existing = repairRecordStates.get(sn);
    if (existing) return existing;

    const state = {
      loading: true,
      records: null,
      fetchedAt: 0,
      error: '',
      promise: null
    };
    repairRecordStates.set(sn, state);
    state.promise = fetchDeviceRepairRecords(sn);
    return state;
  }
  function extractOperationRecordRows(payload) {
    return extractRepairRecordRows(payload);
  }

  function operationRecordTimestamp(record) {
    return repairRecordTimestamp(record && (record.operatingTime ?? record.createTime));
  }

  function selectOperationRecords(rawRecords, sn) {
    const normalizedSn = normalizeSn(sn);
    return (Array.isArray(rawRecords) ? rawRecords : [])
      .filter(record => {
        if (!record || !(
          record.operatingTime != null ||
          record.createTime != null ||
          record.description != null
        )) return false;
        const recordSn = normalizeSn(record.deviceSn || record.sn);
        return !recordSn || recordSn === normalizedSn;
      })
      .slice()
      .sort((left, right) => operationRecordTimestamp(right) - operationRecordTimestamp(left))
      .slice(0, OPERATION_RECORD_LIMIT)
      .map(record => ({
        time: formatWarnTime(record.operatingTime ?? record.createTime),
        ip: normalizeSummaryText(record.ipAddress) || '-',
        operator: normalizeSummaryText(record.operatorName) || '-',
        module: normalizeSummaryText(record.modelName) || '-',
        description: normalizeSummaryText(record.description) || '-'
      }));
  }

  async function fetchDeviceOperationRecords(sn) {
    try {
      const token = readSessionToken();
      if (!token) throw new Error(tr('未找到登录凭证', 'Login credentials not found; please sign in again'));

      const language = readSessionLanguage();
      const response = await fetch(`${APP_ORIGIN}${OPERATION_RECORD_API_PATH}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: token,
          language,
          'Accept-Language': language,
          'x-platform-header': PLATFORM_HEADER_VALUE
        },
        body: JSON.stringify({
          searchValue: sn,
          pageSize: OPERATION_RECORD_LIMIT,
          direction: null,
          cursorCreateTime: null,
          cursorId: null
        })
      });

      if (!response.ok) throw new Error(tr(`接口返回 ${response.status}`, `API returned ${response.status}`));
      const payload = await response.json();
      const rows = extractOperationRecordRows(payload);
      operationRecordStates.set(sn, {
        loading: false,
        records: selectOperationRecords(rows, sn),
        fetchedAt: Date.now(),
        error: '',
        promise: null
      });
    } catch (error) {
      operationRecordStates.set(sn, {
        loading: false,
        records: null,
        fetchedAt: Date.now(),
        error: normalizeSummaryText(error && error.message ? error.message : error) || tr('读取失败', 'Load failed'),
        promise: null
      });
    }
    scheduleApply();
  }

  function ensureOperationRecordState(sn) {
    const existing = operationRecordStates.get(sn);
    if (existing) return existing;

    const state = {
      loading: true,
      records: null,
      fetchedAt: 0,
      error: '',
      promise: null
    };
    operationRecordStates.set(sn, state);
    state.promise = fetchDeviceOperationRecords(sn);
    return state;
  }

  function selectCurrentAlarmRecord(rawRecords, sn) {
    const normalizedSn = normalizeSn(sn);
    const rows = (Array.isArray(rawRecords) ? rawRecords : [])
      .filter(record => {
        const recordSn = normalizeSn(record && record.deviceSn);
        return !recordSn || recordSn === normalizedSn;
      })
      .slice()
      .sort((left, right) => warnRecordTimestamp(right.warnTime) - warnRecordTimestamp(left.warnTime));
    const record = rows[0];
    if (!record) return null;

    const location = formatAlarmLocation(record);
    const coordinate = normalizeSummaryText(record.deviceLocation);
    return {
      warnTime: formatWarnTime(record.warnTime),
      warnDesc: normalizeSummaryText(record.warnDesc) || '-',
      warnType: normalizeSummaryText(record.warnType),
      location,
      coordinate: coordinate && coordinate !== '-' ? coordinate : ''
    };
  }

  async function fetchCurrentAlarmRecord(sn) {
    const token = readSessionToken();
    if (!token) throw new Error(tr('未找到登录凭证', 'Login credentials not found; please sign in again'));

    const range = buildFaultRecordQueryRange();
    const language = readSessionLanguage();
    const response = await fetch(`${APP_ORIGIN}${FAULT_RECORD_API_PATH}`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json;charset=UTF-8',
        Authorization: token,
        language,
        'Accept-Language': language,
        'x-platform-header': PLATFORM_HEADER_VALUE
      },
      body: JSON.stringify({
        searchValue: sn,
        warnBeginTime: range.warnBeginTime,
        warnEndTime: range.warnEndTime,
        searchBeginTime: range.searchBeginTime,
        searchEndTime: range.searchEndTime,
        pageSize: 50,
        cursorWarnTime: null,
        cursorId: null
      })
    });

    if (!response.ok) throw new Error(tr(`接口返回 ${response.status}`, `API returned ${response.status}`));
    const payload = await response.json();
    return selectCurrentAlarmRecord(extractFaultRecordRows(payload), sn);
  }

  async function fetchDeviceAbnormalRecords(sn) {
    try {
      const token = readSessionToken();
      if (!token) throw new Error(tr('未找到登录凭证', 'Login credentials not found; please sign in again'));

      const range = buildFaultRecordQueryRange();
      const language = readSessionLanguage();
      const response = await fetch(`${APP_ORIGIN}${FAULT_RECORD_API_PATH}`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: token,
          language,
          'Accept-Language': language,
          'x-platform-header': PLATFORM_HEADER_VALUE
        },
        body: JSON.stringify({
          searchValue: sn,
          warnBeginTime: range.warnBeginTime,
          warnEndTime: range.warnEndTime,
          searchBeginTime: range.searchBeginTime,
          searchEndTime: range.searchEndTime,
          pageSize: 50,
          cursorWarnTime: null,
          cursorId: null,
          warnType: 31
        })
      });

      if (!response.ok) throw new Error(tr(`接口返回 ${response.status}`, `API returned ${response.status}`));
      const payload = await response.json();
      const rows = extractFaultRecordRows(payload);
      faultRecordStates.set(sn, {
        loading: false,
        records: selectFaultRecords(rows, sn),
        fetchedAt: Date.now(),
        error: '',
        promise: null
      });
    } catch (error) {
      faultRecordStates.set(sn, {
        loading: false,
        records: null,
        fetchedAt: Date.now(),
        error: normalizeSummaryText(error && error.message ? error.message : error) || tr('读取失败', 'Load failed'),
        promise: null
      });
    }
    scheduleApply();
    return faultRecordStates.get(sn) || null;
  }

  function ensureFaultRecordState(sn) {
    const existing = faultRecordStates.get(sn);
    if (existing) return existing;

    const state = {
      loading: true,
      records: null,
      fetchedAt: 0,
      error: '',
      promise: null
    };
    faultRecordStates.set(sn, state);
    state.promise = fetchDeviceAbnormalRecords(sn);
    return state;
  }

  function findFaultAlarmCard() {
    const cards = [...document.querySelectorAll('.device-info')];
    for (const card of cards) {
      if (!card.getClientRects().length) continue;
      const hasFaultTitle = [...card.querySelectorAll('.item-title')].some(element =>
        nativeTextStartsWith(compactText(element), NATIVE_LABELS.faultAlarm)
      );
      if (hasFaultTitle) return card;
    }
    return null;
  }

  function readDetailSnForFaultRecords(card) {
    const urlSn = readDetailSnFromLocation();
    if (urlSn) return urlSn;

    pendingMapSummary = normalizePendingMapSummary(
      gm.get(KEYS.pendingMapSummary, pendingMapSummary)
    );
    if (pendingMapSummaryIsFresh() && pendingMapSummary.sn) return pendingMapSummary.sn;
    if (detailMapSn) return detailMapSn;

    for (const title of card.querySelectorAll('.item-title')) {
      const label = compactText(title);
      if (!/(^|设备)(SN|序列号)/i.test(label) && !nativeTextIncludes(label, NATIVE_LABELS.deviceSn)) continue;
      let value = title.nextElementSibling;
      while (value && !value.classList.contains('item-text')) value = value.nextElementSibling;
      const sn = normalizeSn(value && (value.innerText || value.textContent || ''));
      if (isLikelySn(sn)) return sn;
    }

    const text = String(card.textContent || '');
    const match = text.match(/\bSVE[A-Z0-9._-]{6,}\b/i);
    return match ? normalizeSn(match[0]) : '';
  }

  function ensureFaultRecordPanel(card) {
    const parent = card.parentElement;
    if (!parent) return null;

    // 告警记录改为设备信息卡后面的普通区块，不再绝对定位或覆盖页面内容。
    card.classList.remove('sveav-fault-host');
    let panel = [...parent.children].find(element =>
      element.classList && element.classList.contains('sveav-fault-records')
    );
    if (!panel) {
      panel = document.createElement('section');
      panel.className = 'sveav-fault-records';
      panel.setAttribute('role', 'region');
      panel.setAttribute('aria-label', tr('设备异常、维保与操作记录'));
    }

    card.querySelectorAll('.sveav-fault-records').forEach(element => element.remove());
    [...parent.children].forEach(element => {
      if (element !== panel && element.classList && element.classList.contains('sveav-fault-records')) {
        element.remove();
      }
    });

    if (panel.parentElement !== parent || panel.previousElementSibling !== card) {
      card.insertAdjacentElement('afterend', panel);
    }
    return panel;
  }

  function alarmVideoText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function alarmVideoElementVisible(element) {
    if (!element || !element.isConnected) return false;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const style = window.getComputedStyle(element);
    return style.display !== 'none'
      && style.visibility !== 'hidden'
      && Number.parseFloat(style.opacity || '1') > 0;
  }

  function isAlarmVideoLogPage() {
    return location.origin === APP_ORIGIN && /^\/videoLog(?:\/|$)/i.test(location.pathname);
  }

  function parseAlarmWallTime(value) {
    const match = alarmVideoText(value).match(ALARM_WALL_TIME_RE);
    if (!match) return null;
    const [, year, month, day, hour, minute, second] = match.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    if (Number.isNaN(date.getTime())
      || date.getUTCFullYear() !== year
      || date.getUTCMonth() !== month - 1
      || date.getUTCDate() !== day
      || date.getUTCHours() !== hour
      || date.getUTCMinutes() !== minute
      || date.getUTCSeconds() !== second) return null;
    return date;
  }

  function shiftAlarmWallTime(value, minutes) {
    const date = parseAlarmWallTime(value);
    if (!date) throw new Error(tr(`无效车机时间：${value}`, `Invalid device time: ${value}`));
    const shifted = new Date(date.getTime() + minutes * 60 * 1000);
    const pad = part => String(part).padStart(2, '0');
    return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())} `
      + `${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
  }

  function wallClockPartsInTimeZone(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(date);
    const values = {};
    for (const part of parts) {
      if (part.type !== 'literal') values[part.type] = part.value;
    }
    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
      hour: Number(values.hour),
      minute: Number(values.minute),
      second: Number(values.second)
    };
  }

  function formatWallClockParts(parts) {
    const pad = part => String(part).padStart(2, '0');
    return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} `
      + `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
  }

  function timeZoneOffsetMilliseconds(date, timeZone) {
    const parts = wallClockPartsInTimeZone(date, timeZone);
    const wallAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    return wallAsUtc - Math.floor(date.getTime() / 1000) * 1000;
  }

  function wallClockInstantInTimeZone(value, timeZone) {
    const wallDate = parseAlarmWallTime(value);
    if (!wallDate) return null;
    const wallAsUtc = wallDate.getTime();
    let instant = wallAsUtc;
    for (let index = 0; index < 4; index += 1) {
      const next = wallAsUtc - timeZoneOffsetMilliseconds(new Date(instant), timeZone);
      if (next === instant) break;
      instant = next;
    }
    return new Date(instant);
  }

  function resolveCountryTimeZone(country) {
    const key = normalizeSummaryText(country).toLowerCase();
    return key ? COUNTRY_TIME_ZONES[key] || '' : '';
  }

  function readLiveDeviceClockWallTime() {
    const text = document.body ? String(document.body.innerText || '') : '';
    const match = text.match(LIVE_DEVICE_CLOCK_RE);
    return match ? match[1].replace(/\s+/g, ' ') : '';
  }

  function readLiveDeviceChinaOffsetMinutes() {
    if (liveDeviceChinaOffsetCache !== null
      && Date.now() - liveDeviceChinaOffsetFetchedAt <= LIVE_DEVICE_OFFSET_CACHE_MS) {
      return liveDeviceChinaOffsetCache;
    }

    const deviceWallTime = parseAlarmWallTime(readLiveDeviceClockWallTime());
    if (!deviceWallTime) return null;
    const chinaNow = wallClockPartsInTimeZone(new Date(), CHINA_TIME_ZONE);
    const chinaWallAsUtc = Date.UTC(
      chinaNow.year,
      chinaNow.month - 1,
      chinaNow.day,
      chinaNow.hour,
      chinaNow.minute,
      chinaNow.second
    );
    const rawMinutes = (chinaWallAsUtc - deviceWallTime.getTime()) / 60000;
    if (!Number.isFinite(rawMinutes) || Math.abs(rawMinutes) > 18 * 60) return null;
    const roundedMinutes = Math.round(rawMinutes / 15) * 15;
    liveDeviceChinaOffsetCache = roundedMinutes;
    liveDeviceChinaOffsetFetchedAt = Date.now();
    return roundedMinutes;
  }

  function formatChinaTimeFromDeviceClock(value, country) {
    const sourceTimeZone = resolveCountryTimeZone(country);
    if (sourceTimeZone) {
      try {
        const instant = wallClockInstantInTimeZone(value, sourceTimeZone);
        if (instant) {
          return formatWallClockParts(wallClockPartsInTimeZone(instant, CHINA_TIME_ZONE));
        }
      } catch {
        // Fall back to the live device-clock offset when a country timezone is unavailable.
      }
    }

    const deviceWallTime = parseAlarmWallTime(value);
    const offsetMinutes = readLiveDeviceChinaOffsetMinutes();
    if (!deviceWallTime || offsetMinutes === null) return '';
    const chinaDate = new Date(deviceWallTime.getTime() + offsetMinutes * 60 * 1000);
    const pad = part => String(part).padStart(2, '0');
    return `${chinaDate.getUTCFullYear()}-${pad(chinaDate.getUTCMonth() + 1)}-${pad(chinaDate.getUTCDate())} `
      + `${pad(chinaDate.getUTCHours())}:${pad(chinaDate.getUTCMinutes())}:${pad(chinaDate.getUTCSeconds())}`;
  }
  function readPendingAlarmVideoSearch() {
    let pending = null;
    try {
      pending = JSON.parse(localStorage.getItem(ALARM_PENDING_VIDEO_SEARCH_KEY) || 'null');
    } catch {
      return null;
    }
    if (!pending || !isLikelySn(normalizeSn(pending.sn))
      || pending.timeBasis !== 'uop-device-wall-clock'
      || !parseAlarmWallTime(pending.alarmTime)
      || !parseAlarmWallTime(pending.startTime)
      || !parseAlarmWallTime(pending.endTime)) return null;
    if (Date.now() - Number(pending.createdAt || 0) > ALARM_VIDEO_SEARCH_TTL_MS) {
      clearPendingAlarmVideoSearch();
      return null;
    }
    return pending;
  }

  function writePendingAlarmVideoSearch(pending) {
    try {
      localStorage.setItem(ALARM_PENDING_VIDEO_SEARCH_KEY, JSON.stringify(pending));
    } catch {
      throw new Error(tr('无法保存视频查询任务', 'Could not save the video-search task'));
    }
  }

  function clearPendingAlarmVideoSearch() {
    try {
      localStorage.removeItem(ALARM_PENDING_VIDEO_SEARCH_KEY);
    } catch {
      // Pending state is optional when the current page blocks storage.
    }
  }

  function requestWorkspaceOpenVideo() {
    if (!isInsideWorkspaceShell()) return Promise.resolve({ ok: false, message: '' });
    return new Promise((resolve) => {
      let settled = false;
      const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      const finish = (ok, message = '') => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        window.removeEventListener('message', receive);
        resolve({ ok, message });
      };
      const receive = (event) => {
        if (event.origin !== WORKSPACE_SHELL_ORIGIN || event.source !== window.top) return;
        if (!event.data || event.data.type !== OPEN_VIDEO_ACK || event.data.id !== id) return;
        finish(Boolean(event.data.ok), String(event.data.message || ''));
      };
      const timer = window.setTimeout(() => finish(false, tr('打开视频查询超时', 'Opening the video search timed out')), 6000);
      window.addEventListener('message', receive);
      try {
        window.top.postMessage({ type: OPEN_VIDEO_REQUEST, id }, WORKSPACE_SHELL_ORIGIN);
      } catch {
        finish(false, tr('无法通知外层工作台', 'Could not notify the outer workspace'));
      }
    });
  }

  function findAlarmNativeVideoTab() {
    return [...document.querySelectorAll('.tag-item')].find(element => {
      if (!alarmVideoElementVisible(element)) return false;
      const text = alarmVideoText(element.textContent);
      return /^(?:视频[\s/&与和]*日志|日志[\s/&与和]*视频|videos?[\s/&]?logs?|logs?[\s/&]?videos?)$/i
        .test(text);
    }) || null;
  }

  function buildAlarmVideoLogUrl() {
    const url = new URL(location.href);
    url.pathname = ALARM_VIDEO_LOG_PATH;
    for (const key of ['type', 'id', 'sn', 'deviceId', 'deviceSn', 'model', 'tab']) {
      url.searchParams.delete(key);
    }
    const saved = readNavigationContext();
    for (const key of AUTH_QUERY_KEYS) {
      if (!url.searchParams.get(key) && saved[key]) url.searchParams.set(key, saved[key]);
    }
    url.searchParams.set('_t', String(Date.now()));
    url.hash = '';
    return url.href;
  }

  async function switchToAlarmVideoPage() {
    if (isAlarmVideoLogPage()) return;

    // 优先交给工作台原生 update_menu 路由；若外层未加载桥接脚本，则只让
    // 当前业务 iframe 导航到视频页，不刷新整个工作台外壳。
    if (isInsideWorkspaceShell()) {
      postWorkspaceMenuUpdate(buildAlarmVideoLogUrl());
      try {
        await waitForValue(() => isAlarmVideoLogPage(), 1400, 120);
        if (isAlarmVideoLogPage()) return;
      } catch {
        // 继续使用 iframe 内直接导航兜底。
      }
    }

    const tab = findAlarmNativeVideoTab();
    if (tab) {
      const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
        ? unsafeWindow
        : window;
      pageWindow.HTMLElement.prototype.click.call(tab);
      return;
    }

    location.assign(buildAlarmVideoLogUrl());
  }

  let inlineAlarmVideoCleanup = null;

  function extractAlarmApiVideoRows(value) {
    if (Array.isArray(value)) return value;
    if (!value || typeof value !== 'object') return [];
    for (const key of ['data', 'records', 'rows', 'list']) {
      const child = value[key];
      if (Array.isArray(child)) return child;
      if (child && typeof child === 'object') {
        const nested = extractAlarmApiVideoRows(child);
        if (nested.length > 0) return nested;
      }
    }
    return [];
  }

  function normalizeInlineAlarmVideoLink(row) {
    const raw = String(row && (row.downloadLink || row.videoUrl || row.url) || '').trim();
    if (!raw) return '';
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      decoded = raw;
    }
    try {
      const parsed = new URL(decoded, APP_ORIGIN);
      return /^https?:$/i.test(parsed.protocol) ? parsed.href : '';
    } catch {
      return '';
    }
  }

  function formatInlineAlarmVideoDate(date) {
    const pad = part => String(part).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} `
      + `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function readInlineAlarmVideoTime(row) {
    const wallText = alarmVideoText(row && row.extraMsg2);
    const wallDate = parseAlarmWallTime(wallText);
    if (wallDate) return { date: wallDate, text: wallText };

    const raw = row && row.lastCatchTime;
    if (raw === undefined || raw === null || raw === '') return { date: null, text: '' };
    let date = null;
    if (typeof raw === 'number' || /^\d{10,13}$/.test(String(raw).trim())) {
      const numeric = Number(raw);
      if (Number.isFinite(numeric) && numeric > 0) {
        date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
      }
    } else {
      date = new Date(String(raw).replace(' ', 'T'));
    }
    return date && !Number.isNaN(date.getTime())
      ? { date, text: formatInlineAlarmVideoDate(date) }
      : { date: null, text: alarmVideoText(raw) };
  }

  function collectInlineAlarmVideos(rows, sn, alarmTime) {
    const expectedSn = normalizeSn(sn);
    const target = parseAlarmWallTime(alarmTime);
    const seenLinks = new Set();
    const candidates = rows
      .map((row, index) => {
        const rowSn = normalizeSn(row && (row.deviceSn || row.sn));
        return {
          row,
          index,
          rowSn,
          link: normalizeInlineAlarmVideoLink(row),
          time: readInlineAlarmVideoTime(row)
        };
      })
      .filter(candidate => candidate.link && (!candidate.rowSn || candidate.rowSn === expectedSn))
      .filter(candidate => {
        if (seenLinks.has(candidate.link)) return false;
        seenLinks.add(candidate.link);
        return true;
      })
      .map(candidate => ({
        ...candidate,
        distance: target && candidate.time.date
          ? Math.abs(candidate.time.date.getTime() - target.getTime())
          : Number.MAX_SAFE_INTEGER
      }))
      .sort((left, right) => left.distance - right.distance || left.index - right.index);

    if (candidates.length === 0) throw new Error(tr('未找到目标 SN 的可播放视频记录', 'No playable videos were found for the target SN'));
    return candidates;
  }

  function selectInlineAlarmVideo(rows, sn, alarmTime) {
    return collectInlineAlarmVideos(rows, sn, alarmTime)[0];
  }

  async function queryInlineAlarmVideoRows(sn, alarmTime, rangeMinutes) {
    const result = await postAlarmActionApi(ALARM_VIDEO_LOG_API_PATH, {
      logType: ALARM_VIDEO_LOG_TYPE,
      deviceType: ALARM_VIDEO_DEVICE_TYPE,
      searchValue: sn,
      searchBeginTimeStr: shiftAlarmWallTime(alarmTime, -rangeMinutes),
      searchEndTimeStr: shiftAlarmWallTime(alarmTime, rangeMinutes),
      pageNo: 1,
      pageSize: ALARM_VIDEO_API_PAGE_SIZE
    });
    return extractAlarmApiVideoRows(result);
  }

  let inlineAlarmVideoModulePromise = null;

  function findInlineAlarmVideoModuleUrl() {
    const isEntryModule = value => /\/assets\/index-[^/]+\.js(?:\?|$)/i.test(String(value || ''));
    const fromScripts = [...document.scripts]
      .map(script => script.src)
      .find(isEntryModule);
    if (fromScripts) return fromScripts;
    try {
      return performance.getEntriesByType('resource')
        .map(entry => entry.name)
        .find(isEntryModule) || '';
    } catch {
      return '';
    }
  }

  function withInlineAlarmVideoTimeout(promise, timeoutMs, message) {
    let timer = 0;
    const timeout = new Promise((resolve, reject) => {
      timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    });
    return Promise.race([promise, timeout]).finally(() => window.clearTimeout(timer));
  }

  async function loadInlineAlarmVideoModule() {
    if (inlineAlarmVideoModulePromise) return inlineAlarmVideoModulePromise;
    const moduleUrl = findInlineAlarmVideoModuleUrl();
    if (!moduleUrl) throw new Error(tr('未找到站点视频签名模块', 'Could not find the site video-signing module'));
    inlineAlarmVideoModulePromise = withInlineAlarmVideoTimeout(
      Promise.resolve().then(() => import(moduleUrl)),
      ALARM_VIDEO_MODULE_IMPORT_TIMEOUT_MS,
      tr('站点视频签名模块加载超时', 'The site video-signing module timed out while loading')
    ).catch(error => {
      inlineAlarmVideoModulePromise = null;
      throw error;
    });
    return inlineAlarmVideoModulePromise;
  }

  async function signInlineAlarmVideoWithNativeModule(privateUrl) {
    const module = await loadInlineAlarmVideoModule();
    const getCredentials = module && (module.f || module.Rr);
    const signUrl = module && (module.a9 || module.g5);
    if (typeof getCredentials !== 'function' || typeof signUrl !== 'function') {
      throw new Error(tr('站点视频签名模块接口不可用', 'The site video-signing module is unavailable'));
    }
    const payload = await getCredentials();
    const data = payload && payload.data ? payload.data : payload;
    const credentials = data && data.credentials;
    if (!credentials || !data.startTime || !data.expiredTime) {
      throw new Error(tr('站点视频临时凭证无效', 'The site video temporary credentials are invalid'));
    }
    return signUrl({
      ...credentials,
      startTime: data.startTime,
      expiredTime: data.expiredTime
    }, decodeURIComponent(privateUrl));
  }

  async function requestInlineAlarmVideoCredentials() {
    const token = readSessionToken();
    if (!token) throw new Error(tr('未找到登录凭证，请重新登录', 'Please sign in again; login credentials were not found'));
    const language = readSessionLanguage();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(`${APP_ORIGIN}${ALARM_VIDEO_CREDENTIALS_API_PATH}`, {
        method: 'GET',
        credentials: 'include',
        signal: controller.signal,
        headers: {
          Authorization: token,
          language,
          'Accept-Language': language,
          'x-platform-header': PLATFORM_HEADER_VALUE
        }
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.msg || tr(`临时凭证接口返回 ${response.status}`, `Temporary credentials API returned ${response.status}`));
      const code = payload && payload.code;
      if (code !== undefined && code !== null && Number(code) !== 0 && Number(code) !== 200) {
        throw new Error(payload?.msg || tr('临时凭证接口返回失败', 'Temporary credentials API request failed'));
      }
      const data = payload && payload.data ? payload.data : payload;
      if (!data || !data.credentials || !data.startTime || !data.expiredTime) {
        throw new Error(tr('临时凭证接口未返回完整数据', 'Temporary credentials API returned incomplete data'));
      }
      return data;
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error(tr('临时凭证接口请求超时', 'Temporary credentials API request timed out'));
      throw error;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function bytesToHex(bytes) {
    return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');
  }

  async function sha1Hex(value) {
    const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(value));
    return bytesToHex(digest);
  }

  async function hmacSha1Bytes(key, value) {
    const rawKey = typeof key === 'string' ? new TextEncoder().encode(key) : key;
    const cryptoKey = await crypto.subtle.importKey(
      'raw', rawKey, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
    );
    return crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(value));
  }

  async function signInlineAlarmVideoWithCosCredentials(privateUrl, data) {
    const credentials = data.credentials;
    const parsed = new URL(privateUrl);
    if (!/^https?:$/i.test(parsed.protocol)) throw new Error(tr('视频地址协议无效', 'The video URL protocol is invalid'));
    let signingPath = parsed.pathname || '/';
    try {
      signingPath = decodeURIComponent(signingPath);
    } catch {
      // Keep the original path if it contains malformed escaping.
    }
    const host = String(credentials.customDomain || parsed.host).trim();
    if (!host) throw new Error(tr('视频临时凭证缺少播放域名', 'The video temporary credentials do not include a playback domain'));
    const keyTime = `${data.startTime};${data.expiredTime}`;
    const httpString = `get\n${signingPath}\n\nhost=${host}\n`;
    const stringToSign = `sha1\n${keyTime}\n${await sha1Hex(httpString)}\n`;
    const signKey = await hmacSha1Bytes(String(credentials.tmpSecretKey || ''), keyTime);
    const signature = bytesToHex(await hmacSha1Bytes(signKey, stringToSign));
    const signedUrl = new URL(`https://${host}${parsed.pathname || '/'}`);
    signedUrl.searchParams.set('q-sign-algorithm', 'sha1');
    signedUrl.searchParams.set('q-ak', String(credentials.tmpSecretId || ''));
    signedUrl.searchParams.set('q-sign-time', keyTime);
    signedUrl.searchParams.set('q-key-time', keyTime);
    signedUrl.searchParams.set('q-header-list', 'host');
    signedUrl.searchParams.set('q-url-param-list', '');
    signedUrl.searchParams.set('q-signature', signature);
    signedUrl.searchParams.set('x-cos-security-token', String(credentials.sessionToken || ''));
    signedUrl.searchParams.set('response-content-disposition', 'inline');
    return signedUrl.href;
  }

  async function signInlineAlarmVideoUrl(privateUrl) {
    try {
      return await signInlineAlarmVideoWithNativeModule(privateUrl);
    } catch (nativeError) {
      console.warn('[SVEAV Inline Video] 原生签名模块不可用，改用内置 COS 签名', nativeError?.message || nativeError);
    }
    const data = await requestInlineAlarmVideoCredentials();
    return signInlineAlarmVideoWithCosCredentials(privateUrl, data);
  }

  function closeInlineAlarmVideo() {
    if (typeof inlineAlarmVideoCleanup === 'function') inlineAlarmVideoCleanup();
  }

  function createInlineAlarmVideoModal(sn, alarmTime) {
    closeInlineAlarmVideo();

    const overlay = document.createElement('div');
    overlay.className = 'sveav-video-modal';
    overlay.innerHTML = `
      <section class="sveav-video-dialog" role="dialog" aria-modal="true" aria-label="${tr('设备视频')}">
        <header class="sveav-video-header">
          <div class="sveav-video-heading">
            <strong>${tr('设备视频')}</strong>
            <span class="sveav-video-context"></span>
            <span class="sveav-video-counter" hidden></span>
          </div>
          <button type="button" class="sveav-video-close" aria-label="${tr('关闭视频')}">${tr('关闭')}</button>
        </header>
        <div class="sveav-video-body">
          <div class="sveav-video-status" role="status"></div>
          <div class="sveav-video-stage" hidden>
            <button type="button" class="sveav-video-arrow sveav-video-arrow-prev" aria-label="${tr('上一个视频')}" hidden>‹</button>
            <video class="sveav-video-player" controls autoplay playsinline preload="metadata"></video>
            <button type="button" class="sveav-video-arrow sveav-video-arrow-next" aria-label="${tr('下一个视频')}" hidden>›</button>
            <div class="sveav-video-play-fallback" hidden>
              <button type="button">▶ ${tr('播放视频')}</button>
            </div>
          </div>
          <div class="sveav-video-nav" hidden>
            <button type="button" class="sveav-video-nav-prev" aria-label="${tr('上一个视频')}">${tr('上一段')}</button>
            <span class="sveav-video-nav-counter"></span>
            <span class="sveav-video-nav-hint">${tr('左右滑动或按 ← → 切换视频')}</span>
            <button type="button" class="sveav-video-nav-next" aria-label="${tr('下一个视频')}">${tr('下一段')}</button>
            <button type="button" class="sveav-video-download" aria-label="${tr('下载视频')}">${tr('下载视频')}</button>
          </div>
        </div>
      </section>
    `;
    document.body.append(overlay);

    const dialog = overlay.querySelector('.sveav-video-dialog');
    const context = overlay.querySelector('.sveav-video-context');
    const headingCounter = overlay.querySelector('.sveav-video-counter');
    const closeButton = overlay.querySelector('.sveav-video-close');
    const status = overlay.querySelector('.sveav-video-status');
    const stage = overlay.querySelector('.sveav-video-stage');
    const video = overlay.querySelector('.sveav-video-player');
    const fallback = overlay.querySelector('.sveav-video-play-fallback');
    const fallbackButton = fallback.querySelector('button');
    const previousArrow = overlay.querySelector('.sveav-video-arrow-prev');
    const nextArrow = overlay.querySelector('.sveav-video-arrow-next');
    const navigation = overlay.querySelector('.sveav-video-nav');
    const navigationPrevious = overlay.querySelector('.sveav-video-nav-prev');
    const navigationNext = overlay.querySelector('.sveav-video-nav-next');
    const navigationCounter = overlay.querySelector('.sveav-video-nav-counter');
    const navigationHint = overlay.querySelector('.sveav-video-nav-hint');
    const downloadButton = overlay.querySelector('.sveav-video-download');
    context.textContent = tr(`${sn}｜告警 ${alarmTime}`, `${sn} | Alarm ${alarmTime}`);

    let closed = false;
    let playlist = [];
    let currentIndex = -1;
    let loadToken = 0;
    let pointerStart = null;
    let currentSignedUrl = '';
    let downloadInProgress = false;
    let endedNormally = false;
    let endedAt = 0;
    let replayInProgress = false;
    let needsReloadForReplay = false;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      loadToken += 1;
      currentSignedUrl = '';
      document.removeEventListener('keydown', onKeyDown, true);
      video.pause();
      video.removeAttribute('src');
      video.load();
      overlay.remove();
      if (inlineAlarmVideoCleanup === cleanup) inlineAlarmVideoCleanup = null;
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cleanup();
        return;
      }
      if (playlist.length < 2) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        switchVideo(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        switchVideo(1);
      }
    };

    inlineAlarmVideoCleanup = cleanup;
    document.addEventListener('keydown', onKeyDown, true);
    closeButton.addEventListener('click', cleanup);
    overlay.addEventListener('click', event => {
      if (event.target === overlay) cleanup();
    });
    dialog.addEventListener('click', event => event.stopPropagation());
    window.setTimeout(() => closeButton.focus({ preventScroll: true }), 0);

    const setStatus = (message, isError = false) => {
      if (closed) return;
      status.hidden = !message;
      status.textContent = message;
      status.classList.toggle('sveav-video-status-error', isError);
    };

    const updateNavigation = () => {
      if (closed) return;
      const hasVideos = playlist.length > 0;
      const hasMultiple = playlist.length > 1;
      const label = hasVideos
        ? tr(`视频 ${currentIndex + 1} / ${playlist.length}`, `Video ${currentIndex + 1} / ${playlist.length}`)
        : '';
      headingCounter.hidden = !label;
      headingCounter.textContent = label;
      navigation.hidden = !hasVideos;
      previousArrow.hidden = !hasMultiple;
      nextArrow.hidden = !hasMultiple;
      navigationPrevious.hidden = !hasMultiple;
      navigationNext.hidden = !hasMultiple;
      navigationHint.hidden = !hasMultiple;
      navigationCounter.hidden = !hasVideos;
      navigationCounter.textContent = hasVideos ? `${currentIndex + 1} / ${playlist.length}` : '';
      downloadButton.disabled = !hasVideos || !currentSignedUrl || downloadInProgress;
    };

    const setFallbackPrompt = (label, message, isError = false) => {
      if (closed) return;
      fallbackButton.textContent = label;
      fallback.hidden = false;
      setStatus(message, isError);
    };

    const showPlayFallback = (message = tr('视频尚未开始播放。若浏览器阻止自动播放，请点击“播放视频”。', 'The video has not started. If autoplay is blocked, click Play video.')) => {
      setFallbackPrompt(`▶ ${tr('播放视频')}`, message, false);
    };

    const isNearVideoEnd = () => {
      if (endedNormally || video.ended) return true;
      const duration = Number(video.duration);
      const currentTime = Number(video.currentTime);
      if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime)) return false;
      // 部分视频的实际内容会比容器标称时长更早结束，使用短片段容差避免误判。
      const tolerance = Math.max(1.5, Math.min(3, duration * 0.15));
      return currentTime >= duration - tolerance;
    };

    const markPlaybackComplete = () => {
      if (closed) return;
      endedNormally = true;
      endedAt = Date.now();
      needsReloadForReplay = true;
      setFallbackPrompt(`↻ ${tr('重新播放')}`, tr('播放完成，点击“重新播放”即可继续观看。', 'Playback finished. Click Play again to continue.'));
    };

    const tryPlay = async () => {
      if (closed || !video.currentSrc || endedNormally || needsReloadForReplay) return;
      try {
        video.muted = true;
        await video.play();
        fallback.hidden = true;
        setStatus(tr('正在播放｜播放器内可调节音量和进度'));
      } catch {
        showPlayFallback();
      }
    };

    async function reloadCurrentVideoForPlayback() {
      if (closed || replayInProgress || currentIndex < 0 || playlist.length === 0) return false;
      replayInProgress = true;
      fallbackButton.disabled = true;
      try {
        // 每次重播都重新签名并重新挂载 src，避开浏览器对已结束媒体源的复用异常。
        return await loadVideoAt(currentIndex, { replay: true });
      } finally {
        replayInProgress = false;
        if (!closed) fallbackButton.disabled = false;
      }
    }

    fallbackButton.addEventListener('click', () => {
      void reloadCurrentVideoForPlayback();
    });
    video.addEventListener('loadeddata', tryPlay);
    video.addEventListener('canplay', tryPlay);
    video.addEventListener('play', () => {
      if (needsReloadForReplay && !replayInProgress) {
        video.pause();
        void reloadCurrentVideoForPlayback();
        return;
      }
      endedNormally = false;
      endedAt = 0;
      fallback.hidden = true;
      setStatus(tr('正在播放｜播放器内可调节音量和进度'));
    });
    video.addEventListener('playing', () => {
      if (needsReloadForReplay) return;
      fallback.hidden = true;
      setStatus(tr('正在播放｜播放器内可调节音量和进度'));
    });
    video.addEventListener('ended', markPlaybackComplete);
    video.addEventListener('error', () => {
      if (closed || !video.currentSrc) return;
      const mediaError = video.error;
      if (!mediaError) {
        if (isNearVideoEnd()) markPlaybackComplete();
        return;
      }
      if (isNearVideoEnd() || Date.now() - endedAt < 2000) {
        markPlaybackComplete();
        return;
      }
      needsReloadForReplay = true;
      setFallbackPrompt(`▶ ${tr('重试播放')}`, tr('视频加载中断，点击“重试播放”重新获取视频地址。', 'Video loading was interrupted. Click Retry playback to reload the video.'), true);
    });
    video.addEventListener('click', event => {
      if (!needsReloadForReplay || replayInProgress) return;
      event.preventDefault();
      event.stopPropagation();
      void reloadCurrentVideoForPlayback();
    });
    async function loadVideoAt(index, options = {}) {
      if (closed || playlist.length === 0) return false;
      const normalizedIndex = (index + playlist.length) % playlist.length;
      const selected = playlist[normalizedIndex];
      const token = ++loadToken;
      currentIndex = normalizedIndex;
      currentSignedUrl = '';
      endedNormally = false;
      endedAt = 0;
      needsReloadForReplay = false;
      fallbackButton.textContent = `▶ ${tr('播放视频')}`;
      fallback.hidden = true;
      updateNavigation();
      stage.hidden = false;
      context.textContent = tr(
        `${sn}｜告警 ${alarmTime}${selected.time.text ? `｜视频 ${selected.time.text}` : ''}`,
        `${sn} | Alarm ${alarmTime}${selected.time.text ? ` | Video ${selected.time.text}` : ''}`
      );
      setStatus(tr(
        `${options.replay ? '正在重新获取' : '正在生成'}第 ${currentIndex + 1} / ${playlist.length} 段视频地址…`,
        `${options.replay ? 'Reloading' : 'Generating'} video URL ${currentIndex + 1} / ${playlist.length}…`
      ));
      try {
        const signedUrl = await signInlineAlarmVideoUrl(selected.link);
        if (closed || token !== loadToken) return false;
        const parsed = new URL(signedUrl);
        if (!/^https?:$/i.test(parsed.protocol)) throw new Error(tr('签名后的视频地址无效', 'The signed video URL is invalid'));
        currentSignedUrl = signedUrl;
        updateNavigation();
        setStatus(tr('视频地址已就绪，正在加载…'));
        video.muted = true;
        video.src = signedUrl;
        video.load();
        window.setTimeout(() => {
          if (!closed && token === loadToken && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
            void tryPlay();
          }
        }, 350);
        return true;
      } catch (error) {
        if (closed || token !== loadToken) return false;
        currentSignedUrl = '';
        updateNavigation();
        stage.hidden = false;
        fallback.hidden = true;
        needsReloadForReplay = true;
        setFallbackPrompt(`▶ ${tr('重试播放')}`, tr(`第 ${currentIndex + 1} 段视频地址生成失败：${error?.message || error}`, `Could not generate video URL ${currentIndex + 1}: ${error?.message || error}`), true);
        return false;
      }
    }

    function switchVideo(direction) {
      if (closed || playlist.length < 2) return;
      void loadVideoAt((currentIndex + direction + playlist.length) % playlist.length);
    }

    function videoDownloadFileName(selected) {
      let extension = 'mp4';
      try {
        const match = new URL(selected?.link || '').pathname.match(/\.([a-z0-9]{2,5})$/i);
        const candidate = match?.[1]?.toLowerCase();
        if (['mp4', 'webm', 'mov', 'm4v'].includes(candidate)) extension = candidate;
      } catch {
        // Use the common video extension when the source path has no suffix.
      }
      const safeSn = String(sn || 'device').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 80);
      const rawTime = String(selected?.time?.text || alarmTime || '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, '_');
      const timePart = rawTime ? `_告警${rawTime}` : '';
      return `${safeSn}${timePart}_视频${currentIndex + 1}.${extension}`;
    }

    async function saveVideoBlob(url, fileName) {
      const response = await fetch(url, { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.size) throw new Error(tr('下载内容为空', 'The downloaded file is empty'));
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
    }

    async function downloadCurrentVideo() {
      if (closed || downloadInProgress) return;
      const selected = playlist[currentIndex];
      const signedUrl = currentSignedUrl;
      if (!selected || !signedUrl) {
        setStatus(tr('视频地址尚未准备好，请稍后再试。', 'The video is not ready yet. Try again shortly.'), true);
        return;
      }
      const fileName = videoDownloadFileName(selected);
      downloadInProgress = true;
      updateNavigation();
      setStatus(tr('正在下载当前视频…', 'Downloading the current video…'));
      try {
        if (typeof GM_download === 'function') {
          GM_download({
            url: signedUrl,
            name: fileName,
            saveAs: false,
            onload() {
              downloadInProgress = false;
              updateNavigation();
              setStatus(tr(`视频已下载：${fileName}`, `Video downloaded: ${fileName}`));
            },
            onerror(error) {
              downloadInProgress = false;
              updateNavigation();
              const detail = error?.details || error?.error || error?.message || tr('下载失败', 'Download failed');
              setStatus(tr(`视频下载失败：${detail}`, `Video download failed: ${detail}`), true);
            }
          });
          return;
        }
        await saveVideoBlob(signedUrl, fileName);
        setStatus(tr(`视频已开始保存：${fileName}`, `Saving video: ${fileName}`));
      } catch (error) {
        setStatus(tr(`视频下载失败：${error?.message || error}`, `Video download failed: ${error?.message || error}`), true);
      } finally {
        if (!closed && downloadInProgress && typeof GM_download !== 'function') {
          downloadInProgress = false;
          updateNavigation();
        }
      }
    }

    downloadButton.addEventListener('click', () => void downloadCurrentVideo());
    previousArrow.addEventListener('click', () => switchVideo(-1));
    nextArrow.addEventListener('click', () => switchVideo(1));
    navigationPrevious.addEventListener('click', () => switchVideo(-1));
    navigationNext.addEventListener('click', () => switchVideo(1));

    stage.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (event.target.closest('button, a, input, textarea, select')) return;
      pointerStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    stage.addEventListener('pointerup', event => {
      if (!pointerStart || pointerStart.id !== event.pointerId) return;
      const dx = event.clientX - pointerStart.x;
      const dy = event.clientY - pointerStart.y;
      pointerStart = null;
      if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        switchVideo(dx < 0 ? 1 : -1);
      }
    });
    stage.addEventListener('pointercancel', () => {
      pointerStart = null;
    });
    stage.addEventListener('wheel', event => {
      if (playlist.length < 2) return;
      if (Math.abs(event.deltaX) < 24 || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.2) return;
      event.preventDefault();
      switchVideo(event.deltaX > 0 ? 1 : -1);
    }, { passive: false });

    return {
      setStatus,
      showError(message) {
        playlist = [];
        currentIndex = -1;
        currentSignedUrl = '';
        updateNavigation();
        stage.hidden = false;
        fallback.hidden = true;
        setStatus(message, true);
      },
      async setVideos(videos, initialIndex = 0) {
        playlist = Array.isArray(videos) ? videos.filter(Boolean) : [];
        currentIndex = -1;
        updateNavigation();
        if (playlist.length === 0) {
          this.showError(tr('没有可播放的视频记录', 'No playable video records'));
          return false;
        }
        return loadVideoAt(initialIndex);
      },
      setVideo(selected) {
        return this.setVideos([selected], 0);
      }
    };
  }

  async function openAlarmVideoInline(record) {
    if (!FEATURE_FLAGS.videoPreview) return false;
    let sn = '';
    let alarmTime = '';
    let modal = null;
    try {
      sn = normalizeSn(record && record.sn);
      alarmTime = alarmVideoText(record && record.rawTime);
      if (!isLikelySn(sn)) throw new Error(tr('当前设备 SN 无效', 'Invalid device SN'));
      if (!parseAlarmWallTime(alarmTime)) throw new Error(tr(`无效车机时间：${record && record.rawTime}`, `Invalid device time: ${record && record.rawTime}`));
      modal = createInlineAlarmVideoModal(sn, alarmTime);

      modal.setStatus(tr(`正在查询 ${sn} 在告警时间前后 30 分钟内的视频…`, `Searching for ${sn} videos within 30 minutes of the alarm…`));
      const rows = await queryInlineAlarmVideoRows(sn, alarmTime, 30);
      let videos = [];
      try {
        videos = collectInlineAlarmVideos(rows, sn, alarmTime);
      } catch {
        videos = [];
      }
      if (videos.length === 0) {
        modal.showError(tr(`${sn} 在告警时间前后 30 分钟内未找到视频，请稍后重试或检查视频是否已上传。`, `No video was found for ${sn} within 30 minutes of the alarm. Try again shortly or check whether it has uploaded.`));
        return false;
      }

      const started = await modal.setVideos(videos, 0);
      if (!started) return false;
      showAlarmActionToast(tr(`已找到 ${sn} 的 ${videos.length} 段视频，可左右滑动切换`, `Found ${videos.length} videos for ${sn}; swipe left or right to switch`));
      return true;
    } catch (error) {
      console.error('[SVEAV Inline Video]', error);
      const message = tr(`视频查询失败：${error && error.message ? error.message : error}`, `Video search failed: ${error && error.message ? error.message : error}`);
      if (modal) modal.showError(message);
      else showAlarmActionToast(message);
      return false;
    }
  }
  async function openAlarmVideoSearch(record) {
    if (!FEATURE_FLAGS.videoPreview) return false;
    let pending;
    try {
      const alarmTime = alarmVideoText(record && record.rawTime);
      if (!parseAlarmWallTime(alarmTime)) throw new Error(tr(`无效车机时间：${record && record.rawTime}`, `Invalid device time: ${record && record.rawTime}`));
      pending = {
        sn: normalizeSn(record.sn),
        alarmTime,
        timeBasis: 'uop-device-wall-clock',
        startTime: shiftAlarmWallTime(alarmTime, -ALARM_VIDEO_RANGE_MINUTES),
        endTime: shiftAlarmWallTime(alarmTime, ALARM_VIDEO_RANGE_MINUTES),
        createdAt: Date.now()
      };
      if (!isLikelySn(pending.sn)) throw new Error(tr('当前设备 SN 无效', 'Invalid device SN'));
      writePendingAlarmVideoSearch(pending);
    } catch (error) {
      clearPendingAlarmVideoSearch();
      showAlarmActionToast(tr(`视频查询准备失败：${error?.message || error}`, `Could not prepare the video search: ${error?.message || error}`));
      return false;
    }

    showAlarmActionToast(tr(`正在打开视频查询：${pending.sn}｜${pending.startTime} 至 ${pending.endTime}`, `Opening video search: ${pending.sn} | ${pending.startTime} to ${pending.endTime}`));
    try {
      await switchToAlarmVideoPage();
      return true;
    } catch (error) {
      // Keep the pending task. Manually opening 视频/日志 will continue the query.
      showAlarmActionToast(tr(`打开视频查询失败：${error?.message || error}`, `Could not open video search: ${error?.message || error}`));
      return false;
    }
  }

  function alarmVideoSnInput() {
    return [...document.querySelectorAll('input.arco-input')]
      .find(alarmVideoElementVisible) || null;
  }

  function alarmVideoRangeInputs() {
    const exact = [...document.querySelectorAll(
      '.arco-picker.arco-picker-range > .arco-picker-input > input'
    )].filter(alarmVideoElementVisible);
    if (exact.length >= 2) return exact;
    return [...document.querySelectorAll('.arco-picker-range input')]
      .filter(alarmVideoElementVisible)
      .slice(0, 2);
  }

  function alarmVideoQueryButton() {
    return [...document.querySelectorAll('button')].find(button => (
      alarmVideoElementVisible(button)
      && /^(?:查询|Query|Search|Rechercher|Buscar|Suchen|Cerca)$/i
        .test(alarmVideoText(button.innerText || button.textContent))
    )) || null;
  }

  async function setAlarmReactiveTextInput(getInput, value) {
    const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
      ? unsafeWindow
      : window;
    const setter = Object.getOwnPropertyDescriptor(
      pageWindow.HTMLInputElement.prototype,
      'value'
    )?.set;
    if (!setter) throw new Error(tr('当前页面不支持自动填写', 'This page does not support automatic input'));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const input = getInput();
      if (!input) {
        await delay(100);
        continue;
      }
      input.focus();
      input.select();
      let inserted = false;
      try {
        inserted = document.execCommand('insertText', false, String(value));
      } catch {
        inserted = false;
      }
      if (!inserted || input.value !== String(value)) setter.call(input, String(value));
      input.dispatchEvent(new pageWindow.InputEvent('input', {
        bubbles: true,
        data: String(value),
        inputType: 'insertText'
      }));
      input.dispatchEvent(new pageWindow.Event('change', { bubbles: true }));
      input.blur();
      await delay(70);
      const current = getInput();
      if (current && alarmVideoText(current.value) === alarmVideoText(value)) return;
    }
    throw new Error(tr('页面未接受视频查询条件', 'The page did not accept the video search criteria'));
  }

  async function typeAlarmDatePart(index, value) {
    const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
      ? unsafeWindow
      : window;
    const setter = Object.getOwnPropertyDescriptor(
      pageWindow.HTMLInputElement.prototype,
      'value'
    )?.set;
    if (!setter) throw new Error(tr('当前页面不支持日期填写', 'This page does not support automatic date input'));

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const input = alarmVideoRangeInputs()[index];
      if (!input) {
        await delay(100);
        continue;
      }
      input.focus();
      try { pageWindow.HTMLElement.prototype.click.call(input); } catch { /* optional */ }
      input.select();
      let inserted = false;
      try {
        inserted = document.execCommand('insertText', false, String(value));
      } catch {
        inserted = false;
      }
      if (!inserted || input.value !== String(value)) setter.call(input, String(value));
      input.dispatchEvent(new pageWindow.InputEvent('input', {
        bubbles: true,
        data: String(value),
        inputType: 'insertText'
      }));
      await delay(60);
      input.dispatchEvent(new pageWindow.KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13
      }));
      input.dispatchEvent(new pageWindow.KeyboardEvent('keyup', {
        bubbles: true,
        key: 'Enter',
        code: 'Enter',
        keyCode: 13,
        which: 13
      }));
      await delay(170);
      const current = alarmVideoRangeInputs()[index];
      if (current && alarmVideoText(current.value) === alarmVideoText(value)) return;
    }
    throw new Error(tr(index === 0 ? '开始时间填写失败' : '结束时间填写失败', index === 0 ? 'Could not fill the start time' : 'Could not fill the end time'));
  }

  function alarmVideoDateConfirmButton() {
    const direct = [...document.querySelectorAll('.arco-picker-btn-confirm')]
      .find(alarmVideoElementVisible);
    if (direct) return direct;
    return [...document.querySelectorAll('button')].find(button => (
      alarmVideoElementVisible(button)
      && /^(?:确定|确认|OK|Confirm)$/i.test(alarmVideoText(button.innerText || button.textContent))
      && button.closest('.arco-picker-dropdown, .arco-picker-container, .arco-picker-panel')
    )) || null;
  }

  async function setAlarmVideoDateRange(startTime, endTime) {
    await typeAlarmDatePart(0, startTime);
    await typeAlarmDatePart(1, endTime);
    await delay(120);
    const confirm = alarmVideoDateConfirmButton();
    if (confirm) {
      const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
        ? unsafeWindow
        : window;
      pageWindow.HTMLElement.prototype.click.call(confirm);
      await delay(180);
    }
    const inputs = alarmVideoRangeInputs();
    if (inputs.length < 2
      || alarmVideoText(inputs[0].value) !== alarmVideoText(startTime)
      || alarmVideoText(inputs[1].value) !== alarmVideoText(endTime)) {
      throw new Error(tr('视频时间范围填写后校验失败', 'The video time range failed validation after input'));
    }
  }

  function alarmVideoResultRows() {
    const central = [...document.querySelectorAll(
      '.vxe-table--body-wrapper.body--wrapper > table.vxe-table--body'
    )].find(alarmVideoElementVisible);
    if (central) {
      const rows = [...central.querySelectorAll(':scope > tbody > tr')];
      if (rows.length) return rows;
    }
    for (const table of document.querySelectorAll('table.vxe-table--body')) {
      if (!alarmVideoElementVisible(table)) continue;
      const rows = [...table.querySelectorAll(':scope > tbody > tr')];
      if (rows.some(row => row.querySelectorAll(':scope > td').length >= 5)) return rows;
    }
    return [];
  }

  function alarmVideoResultsEmpty() {
    if (alarmVideoResultRows().length) return false;
    const text = alarmVideoText(document.body?.innerText || '');
    return /(?:No\s+Data|Total\s+0\s+records?|共\s*0\s*条|暂无数据|没有数据|Aucune\s+donnée|Keine\s+Daten|Sin\s+datos)/i
      .test(text);
  }

  function alarmVideoRowsMatchingSn(sn) {
    const target = normalizeSn(sn);
    return alarmVideoResultRows().filter(row => {
      const text = alarmVideoText(row.innerText || row.textContent).toUpperCase();
      if (text.includes(target)) return true;
      return [...row.querySelectorAll('[title], [aria-label]')].some(element => (
        alarmVideoText(element.getAttribute('title')).toUpperCase().includes(target)
        || alarmVideoText(element.getAttribute('aria-label')).toUpperCase().includes(target)
      ));
    });
  }

  function alarmVideoResultSignature() {
    const rows = alarmVideoResultRows().map(row => alarmVideoText(row.innerText || row.textContent));
    const pager = alarmVideoText(document.querySelector('.vxe-pager')?.innerText || '');
    return JSON.stringify({ rows, pager, empty: alarmVideoResultsEmpty() });
  }

  function alarmVideoQueryLoading() {
    const button = alarmVideoQueryButton();
    if (button?.disabled || button?.classList.contains('arco-btn-loading')) return true;
    return [
      '.vxe-loading--wrapper', '.vxe-table--loading',
      '.arco-spin-mask', '.arco-spin-loading'
    ].some(selector => [...document.querySelectorAll(selector)].some(alarmVideoElementVisible));
  }

  async function waitForAlarmVideoResults(sn, previousSignature, timeoutMs = 22000) {
    const startedAt = Date.now();
    let lastSignature = '';
    let stableSince = startedAt;
    let sawLoading = false;
    let sawTransition = false;
    while (Date.now() - startedAt < timeoutMs) {
      const now = Date.now();
      const loading = alarmVideoQueryLoading();
      const signature = alarmVideoResultSignature();
      if (loading) sawLoading = true;
      if (signature !== previousSignature) sawTransition = true;
      if (signature !== lastSignature || loading) {
        lastSignature = signature;
        stableSince = now;
      }
      const stableFor = now - stableSince;
      if (!loading && stableFor >= 850) {
        const matchingRows = alarmVideoRowsMatchingSn(sn);
        if (matchingRows.length > 0 && (sawTransition || sawLoading || now - startedAt >= 5000)) {
          return 'match';
        }
        if (alarmVideoResultsEmpty()
          && ((sawLoading && now - startedAt >= 2300) || sawTransition || now - startedAt >= 13000)) {
          return 'empty';
        }
        if (alarmVideoResultRows().length > 0
          && matchingRows.length === 0
          && (sawTransition || sawLoading)
          && now - startedAt >= 5000) return 'mismatch';
      }
      await delay(180);
    }
    if (alarmVideoRowsMatchingSn(sn).length > 0) return 'match';
    if (alarmVideoResultsEmpty()) return 'empty';
    if (alarmVideoResultRows().length > 0) return 'mismatch';
    return 'unsettled';
  }

  async function fillAndQueryAlarmVideoSearch(sn, startTime, endTime) {
    const snInput = alarmVideoSnInput();
    if (!snInput) throw new Error(tr('未找到视频查询 SN 输入框', 'Could not find the video-search SN input'));
    if (normalizeSn(snInput.value) !== normalizeSn(sn)) {
      await setAlarmReactiveTextInput(() => alarmVideoSnInput(), sn);
      await delay(90);
    }
    if (alarmVideoRangeInputs().length < 2) throw new Error(tr('未找到视频查询时间范围', 'Could not find the video-search time range'));
    await setAlarmVideoDateRange(startTime, endTime);

    const previousSignature = alarmVideoResultSignature();
    const button = alarmVideoQueryButton();
    if (!button) throw new Error(tr('未找到“查询”按钮', 'Could not find the Query button'));
    const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
      ? unsafeWindow
      : window;
    button.focus();
    pageWindow.HTMLElement.prototype.click.call(button);
    const status = await waitForAlarmVideoResults(sn, previousSignature);
    if (status === 'mismatch') throw new Error(tr('视频结果与目标 SN 不一致', 'The video results do not match the target SN'));
    if (status === 'unsettled') throw new Error(tr('视频查询超时', 'Video search timed out'));
    return status;
  }

  function readAlarmVideoRowTime(row) {
    for (const cell of row.querySelectorAll(':scope > td')) {
      const match = alarmVideoText(cell.innerText || cell.textContent).match(
        /(20\d{2}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/
      );
      if (match) return `${match[1]} ${match[2]}`;
    }
    return '';
  }

  function alarmVideoRowFile(row) {
    for (const cell of row.querySelectorAll(':scope > td')) {
      const match = alarmVideoText(cell.innerText || cell.textContent).match(/[^\s/]+\.mp4\b/i);
      if (match) return match[0];
    }
    return '';
  }

  function selectNearestAlarmVideoRow(sn, alarmTime) {
    const target = alarmTime ? parseAlarmWallTime(alarmTime) : null;
    const rows = alarmVideoRowsMatchingSn(sn);
    if (rows.length === 0) throw new Error(tr('未找到目标 SN 的视频记录', 'No video records were found for the target SN'));
    return rows
      .map((row, index) => {
        const videoTime = readAlarmVideoRowTime(row);
        const parsed = parseAlarmWallTime(videoTime);
        return {
          row,
          index,
          videoTime,
          distance: target && parsed ? Math.abs(parsed.getTime() - target.getTime()) : Number.MAX_SAFE_INTEGER
        };
      })
      .sort((left, right) => left.distance - right.distance || left.index - right.index)[0];
  }

  function alarmVideoPreviewVisible() {
    return [
      '.arco-modal video', 'video.video-play', '.arco-modal .video-play'
    ].some(selector => [...document.querySelectorAll(selector)].some(alarmVideoElementVisible));
  }

  async function openAlarmVideoPreview(selected) {
    const controls = [...selected.row.querySelectorAll('button, a, [role="button"], .arco-btn')];
    const viewButton = controls.find(element => (
      alarmVideoElementVisible(element)
      && /^(?:查看|播放|View|Play|Voir|Ansehen|Visualizar|Visualizza|Bekijk|Wyświetl|Просмотр)$/i
        .test(alarmVideoText(element.innerText || element.textContent))
    ));
    if (!viewButton) throw new Error(tr('视频已找到，但行内没有“查看”按钮', 'A video was found, but its row has no View button'));
    const pageWindow = typeof unsafeWindow === 'object' && unsafeWindow
      ? unsafeWindow
      : window;
    viewButton.focus();
    pageWindow.HTMLElement.prototype.click.call(viewButton);
    try {
      await waitForValue(() => alarmVideoPreviewVisible(), 12000, 120);
    } catch {
      throw new Error(tr('已找到视频，但预览窗口未打开', 'A video was found, but the preview window did not open'));
    }
  }

  async function applyPendingAlarmVideoSearch() {
    if (!FEATURE_FLAGS.videoPreview) {
      clearPendingAlarmVideoSearch();
      return;
    }
    if (alarmVideoSearchRunning || !isAlarmVideoLogPage()) return;
    const pending = readPendingAlarmVideoSearch();
    if (!pending) return;
    if (!alarmVideoSnInput() || alarmVideoRangeInputs().length < 2 || !alarmVideoQueryButton()) return;

    alarmVideoSearchRunning = true;
    let selected = null;
    try {
      let rangeMinutes = ALARM_VIDEO_RANGE_MINUTES;
      let status = await fillAndQueryAlarmVideoSearch(
        pending.sn,
        shiftAlarmWallTime(pending.alarmTime, -rangeMinutes),
        shiftAlarmWallTime(pending.alarmTime, rangeMinutes)
      );

      if (status === 'empty') {
        rangeMinutes = 20;
        showAlarmActionToast(tr('±10 分钟无结果，扩大到 ±20 分钟', 'No result at ±10 minutes; expanding to ±20 minutes'));
        status = await fillAndQueryAlarmVideoSearch(
          pending.sn,
          shiftAlarmWallTime(pending.alarmTime, -rangeMinutes),
          shiftAlarmWallTime(pending.alarmTime, rangeMinutes)
        );
      }
      if (status === 'empty') {
        rangeMinutes = 30;
        showAlarmActionToast(tr('±20 分钟无结果，扩大到 ±30 分钟', 'No result at ±20 minutes; expanding to ±30 minutes'));
        status = await fillAndQueryAlarmVideoSearch(
          pending.sn,
          shiftAlarmWallTime(pending.alarmTime, -rangeMinutes),
          shiftAlarmWallTime(pending.alarmTime, rangeMinutes)
        );
      }

      if (status === 'empty') {
        showAlarmActionToast(tr(`${pending.sn} 在告警时间前后 30 分钟内未找到视频`, `No video was found for ${pending.sn} within 30 minutes of the alarm`));
        return;
      }

      selected = selectNearestAlarmVideoRow(pending.sn, pending.alarmTime);
      await openAlarmVideoPreview(selected);
      const file = alarmVideoRowFile(selected.row);
      showAlarmActionToast(tr(
        `已打开 ${pending.sn} 的视频${selected.videoTime ? `｜${selected.videoTime}` : ''}${file ? `｜${file}` : ''}`,
        `Opened video for ${pending.sn}${selected.videoTime ? ` | ${selected.videoTime}` : ''}${file ? ` | ${file}` : ''}`
      ));
    } catch (error) {
      console.error('[SVEAV Fault Video]', error);
      showAlarmActionToast(tr(`视频查询失败：${error?.message || error}`, `Video search failed: ${error?.message || error}`));
    } finally {
      clearPendingAlarmVideoSearch();
      alarmVideoSearchRunning = false;
    }
  }

  function appendFaultRecordLine(container, label, value, className = '', suffix = '') {
    const line = document.createElement('div');
    line.className = `sveav-fault-line${className ? ` ${className}` : ''}`;

    const labelElement = document.createElement('span');
    labelElement.className = 'sveav-fault-label';
    const localizedLabel = tr(String(label));
    labelElement.textContent = pluginLocale === 'en-US' ? `${localizedLabel}: ` : `${localizedLabel}：`;

    const valueElement = document.createElement('span');
    valueElement.className = 'sveav-fault-value';
    valueElement.textContent = value;
    if (suffix) {
      const suffixElement = document.createElement('span');
      suffixElement.className = 'sveav-fault-china-time';
      suffixElement.textContent = suffix;
      valueElement.append(suffixElement);
    }

    line.append(labelElement, valueElement);
    container.append(line);
  }

  function recordStateSignature(state) {
    return state.loading
      ? 'loading'
      : state.error
        ? `error:${state.error}`
        : `records:${JSON.stringify(state.records || [])}`;
  }

  function createRecordColumn(titleText, scopeText) {
    const column = document.createElement('section');
    column.className = 'sveav-fault-column';

    const heading = document.createElement('div');
    heading.className = 'sveav-fault-column-heading';
    const title = document.createElement('strong');
    title.textContent = titleText;
    const scope = document.createElement('span');
    scope.className = 'sveav-fault-column-scope';
    scope.textContent = scopeText;
    heading.append(title, scope);

    const content = document.createElement('div');
    content.className = 'sveav-fault-column-content';
    column.append(heading, content);
    return { column, content };
  }

  function appendRecordStatus(container, messageText, options = {}) {
    const message = document.createElement('div');
    message.className = 'sveav-fault-column-message';
    if (options.error) message.classList.add('sveav-fault-error');
    const text = document.createElement('span');
    text.textContent = messageText;
    message.append(text);

    if (typeof options.onRetry === 'function') {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'sveav-fault-retry';
      retry.textContent = tr('重试');
      retry.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        options.onRetry();
      });
      message.append(retry);
    }
    container.append(message);
  }


  function closeInlineAlarmLocation() {
    if (typeof inlineAlarmLocationCleanup === 'function') inlineAlarmLocationCleanup();
  }

  function buildAlarmLocationPreviewUrl(record) {
    const url = new URL(ALARM_LOCATION_PREVIEW_PATH, APP_ORIGIN);
    const current = new URLSearchParams(location.search);
    const saved = readNavigationContext();
    for (const key of AUTH_QUERY_KEYS) {
      const value = current.get(key) || saved[key];
      if (value) url.searchParams.set(key, value);
    }
    url.searchParams.set('sn', record.locationView.deviceSn);
    url.searchParams.set('_t', String(Date.now()));
    url.hash = '';
    return url.href;
  }

  function alarmLocationRowMatches(row, record) {
    if (!row) return false;
    const text = normalizeSummaryText(row.textContent);
    const expectedTimes = [
      normalizeSummaryText(record && record.warnTime),
      normalizeSummaryText(record && record.rawTime)
    ].filter(Boolean);
    if (expectedTimes.length && !expectedTimes.some(value => text.includes(value))) return false;
    const expectedDesc = normalizeSummaryText(record && record.warnDesc);
    if (expectedDesc && expectedDesc !== '-' && !text.includes(expectedDesc)) return false;
    const expectedSn = normalizeSn(record && record.locationView && record.locationView.deviceSn)
      || normalizeSn(record && record.sn);
    if (expectedSn && !text.includes(expectedSn)) return false;
    return Boolean(row.querySelector('.alarm-location-view-btn'));
  }

  function activateAlarmLocationPreviewDocument(doc, modal) {
    const wrapper = modal.closest('.arco-modal-wrapper');
    const container = wrapper && wrapper.closest('.arco-modal-container');
    if (!wrapper || !container) throw new Error(tr('无法定位原生位置弹窗容器', 'Could not locate the native location-dialog container'));

    container.setAttribute('data-sveav-location-container', '1');
    wrapper.setAttribute('data-sveav-location-wrapper', '1');
    const style = doc.createElement('style');
    style.setAttribute('data-sveav-location-preview-style', '1');
    style.textContent = `
      html.sveav-location-preview-active,
      html.sveav-location-preview-active body {
        margin: 0 !important;
        background: transparent !important;
        overflow: hidden !important;
      }
      html.sveav-location-preview-active body > * {
        visibility: hidden !important;
      }
      html.sveav-location-preview-active body > [data-sveav-location-container] {
        visibility: visible !important;
      }
      html.sveav-location-preview-active [data-sveav-location-container] > * {
        visibility: hidden !important;
      }
      html.sveav-location-preview-active [data-sveav-location-container] > .arco-modal-mask,
      html.sveav-location-preview-active [data-sveav-location-container] > [data-sveav-location-wrapper] {
        visibility: visible !important;
      }
      html.sveav-location-preview-active [data-sveav-location-container] > .arco-modal-mask {
        background: rgba(19, 35, 50, .42) !important;
      }
      html.sveav-location-preview-active [data-sveav-location-wrapper] .arco-modal {
        box-shadow: 0 22px 64px rgba(8, 25, 40, .28) !important;
      }
    `;
    doc.head.append(style);
    doc.documentElement.classList.add('sveav-location-preview-active');
  }

  function createInlineAlarmLocationModal(record) {
    closeInlineAlarmLocation();

    const overlay = document.createElement('div');
    overlay.className = 'sveav-location-modal';
    overlay.innerHTML = `
      <section class="sveav-location-dialog" role="dialog" aria-modal="true" aria-label="${tr('告警位置')}">
        <div class="sveav-location-loading" role="status">
          <strong>${tr('正在打开告警位置…')}</strong>
          <span>${tr(`正在读取 ${record.warnTime} 的原生地图位置`, `Loading the native map location for ${record.warnTime}`)}</span>
        </div>
        <button type="button" class="sveav-location-close" aria-label="${tr('关闭告警位置')}">${tr('关闭')}</button>
        <iframe class="sveav-location-frame" title="${tr('告警位置地图')}"></iframe>
      </section>
    `;
    document.body.append(overlay);

    const dialog = overlay.querySelector('.sveav-location-dialog');
    const loading = overlay.querySelector('.sveav-location-loading');
    const loadingTitle = loading.querySelector('strong');
    const loadingDetail = loading.querySelector('span');
    const closeButton = overlay.querySelector('.sveav-location-close');
    const frame = overlay.querySelector('.sveav-location-frame');
    let closed = false;
    let ready = false;
    let pollTimer = null;
    let closeWatchTimer = null;

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (pollTimer) window.clearTimeout(pollTimer);
      if (closeWatchTimer) window.clearInterval(closeWatchTimer);
      try {
        frame.contentWindow?.stop?.();
      } catch {
        // The preview may already have navigated away.
      }
      overlay.remove();
      if (inlineAlarmLocationCleanup === cleanup) inlineAlarmLocationCleanup = null;
    };

    const showError = message => {
      if (closed) return;
      loading.classList.add('sveav-location-loading-error');
      loadingTitle.textContent = tr('告警位置打开失败');
      loadingDetail.textContent = message;
      frame.classList.remove('is-ready');
      dialog.classList.add('is-error');
    };

    const revealModal = () => {
      if (closed || ready) return;
      ready = true;
      if (pollTimer) window.clearTimeout(pollTimer);
      frame.classList.add('is-ready');
      loading.hidden = true;
      loading.style.display = 'none';
      dialog.classList.add('is-ready');
    };

    const watchForClose = nativeModal => {
      if (closed || closeWatchTimer) return;
      let mapWasReady = false;
      let modalMissingSince = 0;
      const intervalMs = 90;
      const missingLimit = 180;

      const cleanupAfterNativeClose = () => {
        window.setTimeout(() => {
          if (!closed) cleanup();
        }, 60);
      };

      const onPreviewDocumentClick = event => {
        const originalTarget = event.target;
        const target = originalTarget && originalTarget.nodeType === 1
          ? originalTarget
          : originalTarget && originalTarget.parentElement;
        if (!target || typeof target.closest !== 'function') return;
        const closeControl = target.closest([
          '.arco-modal-close-btn',
          '.arco-modal-close',
          '[class*="modal-close"]',
          '[class*="close-btn"]',
          '[class*="close-icon"]',
          '[aria-label="Close"]',
          '[aria-label="关闭"]',
          'button[title="关闭"]'
        ].join(','));
        if (closeControl && nativeModal.contains(closeControl)) {
          cleanupAfterNativeClose();
        }
      };

      try {
        frame.contentDocument?.addEventListener('click', onPreviewDocumentClick, true);
      } catch {
        // The polling fallback below still handles close actions.
      }

      closeWatchTimer = window.setInterval(() => {
        try {
          const doc = frame.contentDocument;
          if (!doc) throw new Error(tr('预览文档不可用', 'The preview document is unavailable'));

          const view = doc.defaultView;
          const style = view ? view.getComputedStyle(nativeModal) : null;
          const modalStillOpen = nativeModal
            && nativeModal.isConnected
            && nativeModal.getClientRects().length > 0
            && (!style || (style.display !== 'none'
              && style.visibility !== 'hidden'
              && style.opacity !== '0'));

          if (modalStillOpen) {
            modalMissingSince = 0;
            if (nativeModal.querySelector('.map-wrap .map-path, .map-wrap canvas')) {
              mapWasReady = true;
            }
            return;
          }

          if (!mapWasReady) return;
          if (!modalMissingSince) modalMissingSince = Date.now();
          if (Date.now() - modalMissingSince >= missingLimit) cleanup();
        } catch {
          if (!mapWasReady) return;
          if (!modalMissingSince) modalMissingSince = Date.now();
          if (Date.now() - modalMissingSince >= missingLimit) cleanup();
        }
      }, intervalMs);
    };
    const pollForLocation = () => {
      if (closed) return;
      let doc = null;
      try {
        doc = frame.contentDocument;
      } catch {
        showError(tr('无法读取同源告警页面，请刷新后重试', 'Could not read the alarm page. Refresh and try again.'));
        return;
      }

      if (!doc || !doc.body) {
        pollTimer = window.setTimeout(pollForLocation, 220);
        return;
      }

      const rows = [...doc.querySelectorAll('.vxe-body--row')];
      const row = rows.find(candidate => alarmLocationRowMatches(candidate, record));
      if (!row) {
        if (Date.now() - startedAt > 18000) {
          showError(tr('未在告警记录中找到对应数据，请稍后重试', 'The matching alarm record was not found. Try again shortly.'));
          return;
        }
        pollTimer = window.setTimeout(pollForLocation, 260);
        return;
      }

      const viewButton = row.querySelector('.alarm-location-view-btn');
      if (viewButton) viewButton.click();

      const modalStartedAt = Date.now();
      const waitForModal = () => {
        if (closed) return;
        try {
          const currentDoc = frame.contentDocument;
          const modal = currentDoc && [...currentDoc.querySelectorAll('.arco-modal-draggable')]
            .find(candidate => candidate.querySelector('.map-wrap .map-path, .map-wrap canvas'));
          if (modal) {
            activateAlarmLocationPreviewDocument(currentDoc, modal);
            revealModal();
            watchForClose(modal);
            return;
          }
          if (Date.now() - modalStartedAt > 18000) {
            showError(tr('原生位置地图加载超时，请稍后重试', 'The native location map timed out. Try again shortly.'));
            return;
          }
        } catch {
          showError(tr('原生位置地图加载失败，请刷新后重试', 'Could not load the native location map. Refresh and try again.'));
          return;
        }
        pollTimer = window.setTimeout(waitForModal, 280);
      };
      pollTimer = window.setTimeout(waitForModal, 180);
    };

    const startedAt = Date.now();
    inlineAlarmLocationCleanup = cleanup;
    closeButton.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      cleanup();
    });
    overlay.addEventListener('click', event => {
      if (event.target === overlay) cleanup();
    });
    frame.addEventListener('load', () => {
      window.setTimeout(pollForLocation, 250);
    });
    frame.src = buildAlarmLocationPreviewUrl(record);
    return { overlay, cleanup };
  }

  async function openAlarmLocationInline(record) {
    if (!FEATURE_FLAGS.abnormalRecords || !record || !record.locationView) return false;
    createInlineAlarmLocationModal(record);
    return true;
  }

  let inlineAlarmLocationCleanup = null;

  const ALARM_RECORD_FEATURE_CLASS = 'sveav-alarm-time-cell';
  const ALARM_RECORD_LEGACY_TIME_CELL_CLASS = 'sveav-alarm-time-cell';
  const ALARM_RECORD_OPERATION_COL_CLASS = 'sveav-alarm-operation-col';
  const ALARM_RECORD_OPERATION_HEADER_CLASS = 'sveav-alarm-operation-header';
  const ALARM_RECORD_OPERATION_CELL_CLASS = 'sveav-alarm-operation-cell';
  const ALARM_RECORD_ACTIONS_CLASS = 'sveav-alarm-operation-actions';
  const ALARM_RECORD_OPERATION_WIDTH = 190;

  function isAlarmRecordListPage() {
    return location.origin === APP_ORIGIN && /^\/alarmRecord(?:\/|$)/i.test(location.pathname);
  }

  function alarmRecordHeaderCells(table) {
    const headerRow = table && table.querySelector('.vxe-table--header .vxe-header--row');
    if (!headerRow) return [];
    return [...headerRow.children].filter(cell =>
      cell.classList && cell.classList.contains('vxe-header--column')
    );
  }

  function isAlarmRecordTimeHeader(value) {
    const text = compactLocaleText(value);
    return text === 'time'
      || /车机时间|设备时间/.test(text)
      || /(?:device|vehicle|car|machine|local|record|warning|alarm)time|timestamp/.test(text);
  }

  function isAlarmRecordSnHeader(value) {
    const text = compactLocaleText(value);
    return /设备sn|devicesn|serialnumber|serialno|^sn$/.test(text);
  }

  function isAlarmRecordLocationHeader(value) {
    const text = compactLocaleText(value);
    return /告警位置|警告位置|alarmlocation|warninglocation|faultlocation|location/.test(text);
  }

  function findAlarmRecordTable() {
    for (const table of document.querySelectorAll('.vxe-table')) {
      const headers = alarmRecordHeaderCells(table);
      const hasTime = headers.some(cell => isAlarmRecordTimeHeader(cell.textContent));
      const hasSn = headers.some(cell => isAlarmRecordSnHeader(cell.textContent));
      if (hasTime && hasSn) return table;
    }
    return null;
  }

  function setAlarmRecordWidth(element, width) {
    if (!element || !Number.isFinite(width)) return;
    const next = String(Math.round(width)) + 'px';
    if (element.style.width !== next) element.style.width = next;
  }

  function rememberAlarmRecordBaseWidths(table) {
    if (!table.dataset.sveavAlarmOpsBaseHeaderWidth) {
      const headerTable = table.querySelector('.vxe-table--header');
      const bodyTable = table.querySelector('.vxe-table--body');
      const borderLine = table.querySelector('.vxe-table--header-border-line');
      const headerWidth = parseFloat(headerTable && headerTable.style.width);
      const bodyWidth = parseFloat(bodyTable && bodyTable.style.width);
      const borderWidth = parseFloat(borderLine && borderLine.style.width);
      if (Number.isFinite(headerWidth)) table.dataset.sveavAlarmOpsBaseHeaderWidth = String(headerWidth);
      if (Number.isFinite(bodyWidth)) table.dataset.sveavAlarmOpsBaseBodyWidth = String(bodyWidth);
      if (Number.isFinite(borderWidth)) table.dataset.sveavAlarmOpsBaseBorderWidth = String(borderWidth);
    }
  }

  function expandAlarmRecordTableWidth(table) {
    const headerTable = table.querySelector('.vxe-table--header');
    const bodyTable = table.querySelector('.vxe-table--body');
    const borderLine = table.querySelector('.vxe-table--header-border-line');
    const baseHeader = Number(table.dataset.sveavAlarmOpsBaseHeaderWidth);
    const baseBody = Number(table.dataset.sveavAlarmOpsBaseBodyWidth);
    const baseBorder = Number(table.dataset.sveavAlarmOpsBaseBorderWidth);
    if (Number.isFinite(baseHeader)) setAlarmRecordWidth(headerTable, baseHeader + ALARM_RECORD_OPERATION_WIDTH);
    if (Number.isFinite(baseBody)) setAlarmRecordWidth(bodyTable, baseBody + ALARM_RECORD_OPERATION_WIDTH);
    if (Number.isFinite(baseBorder)) setAlarmRecordWidth(borderLine, baseBorder + ALARM_RECORD_OPERATION_WIDTH);
  }

  function ensureAlarmRecordOperationColumn(table) {
    const headerRow = table.querySelector('.vxe-table--header .vxe-header--row');
    const headerTables = table.querySelectorAll('.vxe-table--header colgroup, .vxe-table--body colgroup');
    if (!headerRow || !headerTables.length) return;

    const originalHeaders = alarmRecordHeaderCells(table);
    const timeHeader = originalHeaders.find(cell => isAlarmRecordTimeHeader(cell.textContent));
    const timeIndex = originalHeaders.indexOf(timeHeader);
    const timeColumnId = timeHeader && timeHeader.getAttribute('colid');

    rememberAlarmRecordBaseWidths(table);
    headerTables.forEach(group => {
      if (group.querySelector(':scope > .' + ALARM_RECORD_OPERATION_COL_CLASS)) return;
      const col = document.createElement('col');
      col.className = ALARM_RECORD_OPERATION_COL_CLASS;
      col.name = 'sveav_alarm_operation_col';
      col.style.width = String(ALARM_RECORD_OPERATION_WIDTH) + 'px';
      const cols = [...group.children].filter(node => node.tagName === 'COL');
      const timeCol = timeColumnId
        ? cols.find(node => node.getAttribute('name') === timeColumnId || node.getAttribute('colid') === timeColumnId)
        : null;
      const before = timeCol || (timeIndex >= 0 ? cols[timeIndex] : null) || cols[0] || null;
      group.insertBefore(col, before);
    });

    if (!headerRow.querySelector(':scope > .' + ALARM_RECORD_OPERATION_HEADER_CLASS)) {
      const header = document.createElement('th');
      header.className = 'vxe-header--column ' + ALARM_RECORD_OPERATION_HEADER_CLASS;
      header.setAttribute('colid', 'sveav_alarm_operation_col');
      header.scope = 'col';
      const content = document.createElement('div');
      content.className = 'vxe-cell';
      const title = document.createElement('span');
      title.className = 'vxe-cell--title';
      title.textContent = tr('设备操作', 'Device actions');
      content.append(title);
      header.append(content);
      headerRow.insertBefore(header, timeHeader || headerRow.firstElementChild);
    }

    table.classList.add('sveav-alarm-record-enhanced');
    expandAlarmRecordTableWidth(table);
  }

  function alarmRecordCellText(cell) {
    if (!cell) return '';
    const content = cell.querySelector('.vxe-cell') || cell;
    return normalizeSummaryText(content.innerText || content.textContent || '');
  }

  function alarmRecordDataCells(row) {
    return [...row.children].filter(cell =>
      cell.classList &&
      cell.classList.contains('vxe-body--column') &&
      !cell.classList.contains(ALARM_RECORD_OPERATION_CELL_CLASS)
    );
  }

  function alarmRecordCellForHeader(row, headerCell) {
    if (!row || !headerCell) return null;
    const cells = alarmRecordDataCells(row);
    const columnId = headerCell.getAttribute('colid');
    if (columnId) {
      const matchedCell = cells.find(cell => cell.getAttribute('colid') === columnId);
      if (matchedCell) return matchedCell;
    }
    const table = row.closest('.vxe-table');
    const headers = alarmRecordHeaderCells(table)
      .filter(cell => !cell.classList.contains(ALARM_RECORD_OPERATION_HEADER_CLASS));
    const index = headers.indexOf(headerCell);
    return index >= 0 ? cells[index] || null : null;
  }

  function parseAlarmRecordRow(row) {
    if (!row) return null;
    const table = row.closest('.vxe-table');
    const headers = alarmRecordHeaderCells(table)
      .filter(cell => !cell.classList.contains(ALARM_RECORD_OPERATION_HEADER_CLASS));
    const timeHeader = headers.find(cell => isAlarmRecordTimeHeader(cell.textContent));
    const snHeader = headers.find(cell => isAlarmRecordSnHeader(cell.textContent));
    const locationHeader = headers.find(cell => isAlarmRecordLocationHeader(cell.textContent));
    const timeCell = alarmRecordCellForHeader(row, timeHeader);
    const snCell = alarmRecordCellForHeader(row, snHeader);
    if (!timeCell || !snCell) return null;

    const timeLabel = timeCell.querySelector('.vxe-cell--label');
    const warnTime = normalizeSummaryText(timeLabel && (timeLabel.innerText || timeLabel.textContent))
      || alarmRecordCellText(timeCell);
    const sn = normalizeSn(alarmRecordCellText(snCell));
    const cells = alarmRecordDataCells(row);
    const timeCellIndex = cells.indexOf(timeCell);
    const recordType = timeCellIndex >= 0 ? alarmRecordCellText(cells[timeCellIndex + 1]) : '';
    const warnDesc = timeCellIndex >= 0 ? alarmRecordCellText(cells[timeCellIndex + 2]) : '';
    const locationCell = alarmRecordCellForHeader(row, locationHeader);
    const locationNode = locationCell && locationCell.querySelector('.alarm-location-content');
    const location = locationNode
      ? normalizeSummaryText(locationNode.innerText || locationNode.textContent)
      : alarmRecordCellText(locationCell);

    if (!warnTime || !isLikelySn(sn)) return null;
    return {
      sn,
      warnTime,
      rawTime: warnTime,
      recordType,
      warnDesc: warnDesc || '-',
      location: location || '-',
      locationView: Boolean(locationCell && locationCell.querySelector('.alarm-location-view-btn'))
    };
  }

  function isAlarmRecordRecoveryRecord(record) {
    const recordType = normalizeSummaryText(record && record.recordType).toLocaleLowerCase();
    if (!recordType) return false;
    return recordType.includes('恢复') ||
      /\b(?:recover(?:ed|y|ing)?|restor(?:ed|ation|ing)?|clear(?:ed|ing)?)\b/i.test(recordType);
  }

  function alarmRecordActionSignature(row, record = parseAlarmRecordRow(row)) {
    return [
      FEATURE_FLAGS.videoPreview ? 'video' : '',
      FEATURE_FLAGS.portAlarmCopy ? 'port' : '',
      isAlarmRecordRecoveryRecord(record) ? 'recovery' : 'alarm'
    ].filter(Boolean).join('|');
  }

  function createAlarmRecordActions(row, record = parseAlarmRecordRow(row)) {
    const actions = document.createElement('span');
    actions.className = ALARM_RECORD_ACTIONS_CLASS;
    if (isAlarmRecordRecoveryRecord(record)) return actions;

    if (FEATURE_FLAGS.videoPreview) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sveav-alarm-row-action sveav-alarm-row-action-video';
      button.textContent = tr('查视频', 'Find video');
      button.title = tr('查询该条告警前后的设备视频', 'Find device video around this alarm');
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (button.disabled) return;
        const record = parseAlarmRecordRow(row);
        if (!record) {
          showAlarmActionToast(tr('无法读取这条告警的时间或 SN', 'Could not read this alarm time or SN'));
          return;
        }
        button.disabled = true;
        button.textContent = tr('查询中…', 'Searching…');
        void openAlarmVideoInline(record).finally(() => {
          window.setTimeout(() => {
            if (!button.isConnected) return;
            button.disabled = false;
            button.textContent = tr('查视频', 'Find video');
          }, 900);
        });
      });
      actions.append(button);
    }

    if (FEATURE_FLAGS.portAlarmCopy) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sveav-alarm-row-action sveav-alarm-row-action-port';
      button.textContent = tr('开端口复制告警');
      button.title = tr('打开当前设备远程端口并复制这条告警', 'Open this device remote port and copy this alarm');
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        if (button.disabled) return;
        const record = parseAlarmRecordRow(row);
        if (!record) {
          showAlarmActionToast(tr('无法读取这条告警的时间或 SN', 'Could not read this alarm time or SN'));
          return;
        }
        void handleFaultPortCopy(button, record, record.sn);
      });
      actions.append(button);
    }

    return actions;
  }

  function createAlarmRecordOperationCell(row) {
    const cell = document.createElement('td');
    cell.className = `vxe-body--column ${ALARM_RECORD_OPERATION_CELL_CLASS}`;
    cell.setAttribute('colid', 'sveav_alarm_operation_col');
    const content = document.createElement('div');
    content.className = 'vxe-cell';
    const record = parseAlarmRecordRow(row);
    content.dataset.sveavActionSignature = alarmRecordActionSignature(row, record);
    content.append(createAlarmRecordActions(row, record));
    cell.append(content);
    return cell;
  }

  function enhanceAlarmRecordRow(row) {
    const record = parseAlarmRecordRow(row);
    if (!record) return;
    const table = row.closest('.vxe-table');
    const timeHeader = alarmRecordHeaderCells(table)
      .find(cell => isAlarmRecordTimeHeader(cell.textContent));
    const timeCell = alarmRecordCellForHeader(row, timeHeader);
    let cell = row.querySelector(':scope > .' + ALARM_RECORD_OPERATION_CELL_CLASS);
    if (!cell) {
      cell = createAlarmRecordOperationCell(row);
      row.insertBefore(cell, timeCell || row.firstElementChild);
      return;
    }
    if (timeCell && cell.nextElementSibling !== timeCell) {
      row.insertBefore(cell, timeCell);
    }
    const content = cell.querySelector(':scope > .vxe-cell');
    if (!content) return;
    const signature = alarmRecordActionSignature(row, record);
    if (content.dataset.sveavActionSignature === signature) return;
    content.dataset.sveavActionSignature = signature;
    content.replaceChildren(createAlarmRecordActions(row, record));
  }

  function restoreAlarmRecordTableWidth(table) {
    const headerTable = table.querySelector('.vxe-table--header');
    const bodyTable = table.querySelector('.vxe-table--body');
    const borderLine = table.querySelector('.vxe-table--header-border-line');
    const baseHeader = Number(table.dataset.sveavAlarmOpsBaseHeaderWidth);
    const baseBody = Number(table.dataset.sveavAlarmOpsBaseBodyWidth);
    const baseBorder = Number(table.dataset.sveavAlarmOpsBaseBorderWidth);
    if (Number.isFinite(baseHeader)) setAlarmRecordWidth(headerTable, baseHeader);
    if (Number.isFinite(baseBody)) setAlarmRecordWidth(bodyTable, baseBody);
    if (Number.isFinite(baseBorder)) setAlarmRecordWidth(borderLine, baseBorder);
  }

  function cleanupAlarmRecordListActions() {
    document.querySelectorAll('.' + ALARM_RECORD_LEGACY_TIME_CELL_CLASS).forEach(cell => {
      const content = cell.querySelector('.vxe-cell');
      if (!content) return;
      content.querySelectorAll(':scope > .sveav-alarm-time-actions').forEach(node => node.remove());
      const timeValue = content.querySelector(':scope > .sveav-alarm-time-value');
      if (timeValue) timeValue.replaceWith(...timeValue.childNodes);
      cell.classList.remove(ALARM_RECORD_LEGACY_TIME_CELL_CLASS);
    });

    document.querySelectorAll('.sveav-alarm-record-enhanced').forEach(table => {
      restoreAlarmRecordTableWidth(table);
      table.querySelectorAll(`.${ALARM_RECORD_OPERATION_CELL_CLASS}, .${ALARM_RECORD_OPERATION_HEADER_CLASS}, .${ALARM_RECORD_OPERATION_COL_CLASS}`).forEach(node => node.remove());
      table.classList.remove('sveav-alarm-record-enhanced');
      delete table.dataset.sveavAlarmOpsBaseHeaderWidth;
      delete table.dataset.sveavAlarmOpsBaseBodyWidth;
      delete table.dataset.sveavAlarmOpsBaseBorderWidth;
    });
  }

  function enhanceAlarmRecordListActions() {
    if (!FEATURE_FLAGS.videoPreview && !FEATURE_FLAGS.portAlarmCopy) {
      cleanupAlarmRecordListActions();
      return;
    }
    if (!isAlarmRecordListPage()) {
      cleanupAlarmRecordListActions();
      return;
    }
    const table = findAlarmRecordTable();
    if (!table) return;
    ensureAlarmRecordOperationColumn(table);
    table.querySelectorAll('.vxe-body--row').forEach(enhanceAlarmRecordRow);
  }
  function renderFaultRecordColumn(container, state, sn, panel) {
    if (!FEATURE_FLAGS.abnormalRecords || !state) return;
    if (state.loading) {
      appendRecordStatus(container, tr('正在读取告警记录…'));
      return;
    }
    if (state.error) {
      appendRecordStatus(container, tr(`告警记录读取失败：${state.error}`, `Failed to load alarm records: ${state.error}`), {
        error: true,
        onRetry() {
          faultRecordStates.delete(sn);
          panel.dataset.sveavFaultSignature = '';
          updateFaultRecordsDisplay();
        }
      });
      return;
    }
    if (!state.records || state.records.length === 0) {
      appendRecordStatus(container, tr('最近 30 天无设备异常记录'));
      return;
    }

    const locationGroups = new Map();
    for (const record of state.records) {
      const locationKey = normalizeSummaryText(record.location).toLocaleLowerCase();
      if (!locationKey || locationKey === '-') continue;
      let group = locationGroups.get(locationKey);
      if (!group) {
        group = { count: 0, colorIndex: -1, color: null };
        locationGroups.set(locationKey, group);
      }
      group.count += 1;
    }

    let colorIndex = 0;
    for (const group of locationGroups.values()) {
      if (group.count < FAULT_LOCATION_HIGHLIGHT_MIN_COUNT) continue;
      group.colorIndex = colorIndex;
      group.color = FAULT_LOCATION_HIGHLIGHT_COLORS[colorIndex % FAULT_LOCATION_HIGHLIGHT_COLORS.length];
      colorIndex += 1;
    }

    const mapContext = resolveDetailMapContext();
    const savedMapSummary = mapSummaries[sn];
    const timeZoneCountry = (mapContext && mapContext.sn === sn ? mapContext.country : '')
      || (savedMapSummary && savedMapSummary.country)
      || '';

    state.records.forEach((record, index) => {
      const item = document.createElement('article');
      item.className = 'sveav-fault-item';
      const locationKey = normalizeSummaryText(record.location).toLocaleLowerCase();
      const locationGroup = locationKey && locationKey !== '-' ? locationGroups.get(locationKey) : null;
      if (locationGroup && locationGroup.color) {
        item.classList.add('sveav-fault-item-location-group');
        item.style.setProperty('--sveav-location-bg', locationGroup.color.background);
        item.style.setProperty('--sveav-location-border', locationGroup.color.border);
        item.style.setProperty('--sveav-location-accent', locationGroup.color.accent);
        item.style.setProperty('--sveav-location-number-bg', locationGroup.color.numberBackground);
        item.style.setProperty('--sveav-location-number-color', locationGroup.color.numberColor);
        item.setAttribute(
          'title',
          tr(
            `告警位置在最近 ${FAULT_RECORD_LIMIT} 条记录中出现 ${locationGroup.count} 次，第 ${locationGroup.colorIndex + 1} 组高亮`,
            `Alarm location appears ${locationGroup.count} times in the latest ${FAULT_RECORD_LIMIT} records; highlighted as group ${locationGroup.colorIndex + 1}`
          )
        );
      }

      const number = document.createElement('span');
      number.className = 'sveav-fault-number';
      number.textContent = String(index + 1);

      const fields = document.createElement('div');
      fields.className = 'sveav-fault-fields';
      const chinaTime = formatChinaTimeFromDeviceClock(record.warnTime, timeZoneCountry);
      appendFaultRecordLine(fields, '车机时间', record.warnTime, 'sveav-fault-line-device-time', chinaTime ? tr(`中国时间：${chinaTime}`, `China time: ${chinaTime}`) : '');
      appendFaultRecordLine(fields, '记录信息', record.warnDesc);
      appendFaultRecordLine(fields, '告警位置', record.location);

      const actions = document.createElement('div');
      actions.className = 'sveav-fault-actions';

      if (FEATURE_FLAGS.portAlarmCopy) {
        const portButton = document.createElement('button');
        portButton.type = 'button';
        portButton.className = 'sveav-fault-action sveav-fault-port-copy';
        portButton.textContent = tr('开端口复制告警');
        portButton.title = tr(`打开当前设备远程端口并复制这条告警：${record.warnTime}`, `Open this device's remote port and copy this alarm: ${record.warnTime}`);
        portButton.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          if (portButton.disabled) return;
          void handleFaultPortCopy(portButton, record, sn);
        });
        actions.append(portButton);
      }

      if (FEATURE_FLAGS.abnormalRecords && record.locationView) {
        const locationButton = document.createElement('button');
        locationButton.type = 'button';
        locationButton.className = 'sveav-fault-action sveav-fault-location';
        locationButton.textContent = tr('查看位置');
        locationButton.title = tr(`查看 ${record.location} 的原生地图位置`, `View the native map location for ${record.location}`);
        locationButton.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          if (locationButton.disabled) return;
          locationButton.disabled = true;
          locationButton.textContent = tr('打开中…');
          openAlarmLocationInline(record).finally(() => {
            window.setTimeout(() => {
              if (!locationButton.isConnected) return;
              locationButton.disabled = false;
              locationButton.textContent = tr('查看位置');
            }, 700);
          });
        });
        actions.append(locationButton);
      }

      if (FEATURE_FLAGS.videoPreview) {
        const videoButton = document.createElement('button');
        videoButton.type = 'button';
        videoButton.className = 'sveav-fault-action sveav-fault-video';
        videoButton.textContent = tr('查看视频');
        videoButton.title = tr(`查询 ${record.warnTime} 前后最近的设备视频`, `Find device videos near ${record.warnTime}`);
        videoButton.addEventListener('click', event => {
          event.preventDefault();
          event.stopPropagation();
          if (videoButton.disabled) return;
          videoButton.disabled = true;
          videoButton.textContent = tr('查询中…');
          openAlarmVideoInline(record).finally(() => {
            window.setTimeout(() => {
              if (!videoButton.isConnected) return;
              videoButton.disabled = false;
              videoButton.textContent = tr('查看视频');
            }, 900);
          });
        });
        actions.append(videoButton);
      }

      if (actions.childElementCount > 0) {
        item.append(number, fields, actions);
      } else {
        item.classList.add('sveav-fault-item-no-video');
        item.append(number, fields);
      }
      container.append(item);
    });
  }

  function renderRepairRecordColumn(container, state, sn, panel) {
    if (!FEATURE_FLAGS.repairRecords || !state) return;
    if (state.loading) {
      appendRecordStatus(container, tr('正在读取维保记录…'));
      return;
    }
    if (state.error) {
      appendRecordStatus(container, tr(`维保记录读取失败：${state.error}`, `Failed to load maintenance records: ${state.error}`), {
        error: true,
        onRetry() {
          repairRecordStates.delete(sn);
          panel.dataset.sveavFaultSignature = '';
          updateFaultRecordsDisplay();
        }
      });
      return;
    }
    if (!state.records || state.records.length === 0) {
      appendRecordStatus(container, tr('暂无维保记录'));
      return;
    }

    state.records.forEach(record => {
      const item = document.createElement('article');
      item.className = 'sveav-repair-item';
      const fields = document.createElement('div');
      fields.className = 'sveav-repair-fields';
      appendFaultRecordLine(fields, '维保日期', record.date);
      appendFaultRecordLine(fields, '维保主题', record.theme);
      item.append(fields);
      container.append(item);
    });
  }

  function appendOperationRecordPair(container, label, value, className) {
    const pair = document.createElement('span');
    pair.className = `sveav-operation-pair ${className}`;
    pair.title = pluginLocale === 'en-US' ? `${tr(String(label))}: ${value}` : `${label}：${value}`;

    const labelElement = document.createElement('span');
    labelElement.className = 'sveav-fault-label';
    labelElement.textContent = pluginLocale === 'en-US' ? `${tr(String(label))}: ` : `${label}：`;

    const valueElement = document.createElement('span');
    valueElement.className = 'sveav-fault-value sveav-operation-value';
    valueElement.textContent = value;

    pair.append(labelElement, valueElement);
    container.append(pair);
  }

  function renderOperationRecordColumn(container, state, sn, panel) {
    if (!FEATURE_FLAGS.operationRecords || !state) return;
    if (state.loading) {
      appendRecordStatus(container, tr('正在读取操作记录…'));
      return;
    }
    if (state.error) {
      appendRecordStatus(container, tr(`操作记录读取失败：${state.error}`, `Failed to load operation records: ${state.error}`), {
        error: true,
        onRetry() {
          operationRecordStates.delete(sn);
          panel.dataset.sveavFaultSignature = '';
          updateFaultRecordsDisplay();
        }
      });
      return;
    }
    if (!state.records || state.records.length === 0) {
      appendRecordStatus(container, tr('暂无操作记录'));
      return;
    }

    state.records.forEach(record => {
      const item = document.createElement('article');
      item.className = 'sveav-operation-item';

      const fields = document.createElement('div');
      fields.className = 'sveav-operation-fields';

      const firstLine = document.createElement('div');
      firstLine.className = 'sveav-operation-line';
      appendOperationRecordPair(firstLine, '操作时间', record.time, 'sveav-operation-pair-time');
      appendOperationRecordPair(firstLine, '操作用户', record.operator, 'sveav-operation-pair-user');

      const secondLine = document.createElement('div');
      secondLine.className = 'sveav-operation-line';
      appendOperationRecordPair(secondLine, '操作模块', record.module, 'sveav-operation-pair-module');
      appendOperationRecordPair(secondLine, '操作描述', record.description, 'sveav-operation-pair-description');

      fields.append(firstLine, secondLine);
      item.append(fields);
      container.append(item);
    });
  }

  let operationRecordHeightFrame = 0;

  function syncRecordLayout(panel) {
    if (!panel || !panel.isConnected) return;
    cancelAnimationFrame(operationRecordHeightFrame);
    operationRecordHeightFrame = requestAnimationFrame(() => {
      if (!panel.isConnected) return;
      const sourceContent = panel.querySelector(
        '.sveav-fault-source-column .sveav-fault-column-content'
      );
      if (!sourceContent || !sourceContent.isConnected) return;

      const faultItems = Array.from(sourceContent.children).filter(
        element => element.classList && element.classList.contains('sveav-fault-item')
      );
      const visibleRows = faultItems.length
        ? faultItems.slice(0, FAULT_VISIBLE_RECORD_LIMIT)
        : Array.from(sourceContent.children).filter(element => element.isConnected);
      if (!visibleRows.length) return;

      const contentStyle = getComputedStyle(sourceContent);
      const rowGap = Number.parseFloat(contentStyle.rowGap) || 0;
      const visibleHeight =
        visibleRows.reduce((total, item) => total + item.getBoundingClientRect().height, 0) +
        rowGap * Math.max(0, visibleRows.length - 1);
      const targetHeight = Math.max(1, Math.ceil(visibleHeight + 2));
      const nextHeight = `${targetHeight}px`;
      if (sourceContent.style.maxHeight !== nextHeight) {
        sourceContent.style.maxHeight = nextHeight;
      }

      const operationContent = panel.querySelector(
        '.sveav-operation-column .sveav-fault-column-content'
      );
      if (!operationContent || !operationContent.isConnected) return;
      // 操作记录始终采用异常列的真实内容高度，不跟随被右侧内容撑高的父级。
      if (operationContent.style.height !== nextHeight) {
        operationContent.style.height = nextHeight;
      }
      if (operationContent.style.maxHeight !== nextHeight) {
        operationContent.style.maxHeight = nextHeight;
      }
    });
  }

  function renderFaultRecordPanel(panel, faultState, repairState, operationState, sn) {
    const faultEnabled = FEATURE_FLAGS.abnormalRecords;
    const repairEnabled = FEATURE_FLAGS.repairRecords;
    const operationEnabled = FEATURE_FLAGS.operationRecords;
    if (!faultEnabled && !repairEnabled && !operationEnabled) {
      panel.remove();
      return;
    }

    const faultSignature = faultEnabled ? recordStateSignature(faultState) : 'off';
    const repairSignature = repairEnabled ? recordStateSignature(repairState) : 'off';
    const operationSignature = operationEnabled ? recordStateSignature(operationState) : 'off';
    const stateSignature = `${faultSignature}|${repairSignature}|${operationSignature}`;
    const expanded = faultRecordExpandedSns.has(sn);
    const signature = `${sn}|${stateSignature}|${expanded ? 'open' : 'closed'}`;
    if (
      panel.dataset.sveavFaultSignature === signature &&
      panel.dataset.sveavFaultSn === sn
    ) {
      return;
    }

    panel.dataset.sveavFaultSignature = signature;
    panel.dataset.sveavFaultSn = sn;
    panel.removeAttribute('aria-busy');

    let panelTitle;
    let panelScope;
    if (faultEnabled && repairEnabled && operationEnabled) {
      panelTitle = tr('设备异常、维保与操作记录');
      panelScope = tr('异常 + 维保 + 操作');
    } else if (faultEnabled && repairEnabled) {
      panelTitle = tr('设备异常与维保记录');
      panelScope = tr('异常 + 维保');
    } else if (faultEnabled && operationEnabled) {
      panelTitle = tr('设备异常与操作记录');
      panelScope = tr('异常 + 操作');
    } else if (repairEnabled && operationEnabled) {
      panelTitle = tr('维保与操作记录');
      panelScope = tr('维保 + 操作');
    } else if (faultEnabled) {
      panelTitle = tr(`最近 ${FAULT_RECORD_LIMIT} 条设备异常`, `Latest ${FAULT_RECORD_LIMIT} device alarms`);
      panelScope = tr('近 30 天 · 仅设备异常');
    } else if (repairEnabled) {
      panelTitle = tr('维保记录');
      panelScope = tr(`最近 ${REPAIR_RECORD_LIMIT} 条`, `Latest ${REPAIR_RECORD_LIMIT}`);
    } else {
      panelTitle = tr('操作记录');
      panelScope = tr(`最近 ${OPERATION_RECORD_LIMIT} 条`, `Latest ${OPERATION_RECORD_LIMIT}`);
    }

    const header = document.createElement('button');
    header.type = 'button';
    header.className = 'sveav-fault-header';
    header.setAttribute('aria-expanded', String(expanded));
    header.title = expanded
      ? tr(`收起${panelTitle}`, `Collapse ${panelTitle}`)
      : tr(`展开${panelTitle}`, `Expand ${panelTitle}`);
    const title = document.createElement('strong');
    title.textContent = panelTitle;
    const scope = document.createElement('span');
    scope.className = 'sveav-fault-scope';
    scope.textContent = panelScope;
    const chevron = document.createElement('span');
    chevron.className = 'sveav-fault-chevron';
    chevron.setAttribute('aria-hidden', 'true');
    chevron.textContent = '▸';
    header.append(title, scope, chevron);
    header.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (faultRecordExpandedSns.has(sn)) {
        faultRecordExpandedSns.delete(sn);
      } else {
        faultRecordExpandedSns.add(sn);
      }
      panel.dataset.sveavFaultSignature = '';
      renderFaultRecordPanel(panel, faultState, repairState, operationState, sn);
    });

    const body = document.createElement('div');
    body.className = 'sveav-fault-body';
    body.hidden = !expanded;
    if (
      (faultEnabled && faultState && faultState.loading) ||
      (repairEnabled && repairState && repairState.loading) ||
      (operationEnabled && operationState && operationState.loading)
    ) {
      panel.setAttribute('aria-busy', 'true');
    }

    const columns = document.createElement('div');
    columns.className = 'sveav-fault-columns';
    const enabledColumnCount = Number(faultEnabled) + Number(repairEnabled) + Number(operationEnabled);
    columns.classList.toggle('sveav-fault-columns-single', enabledColumnCount === 1);
    columns.classList.toggle('sveav-fault-columns-triple', enabledColumnCount === 3);
    columns.classList.toggle('sveav-fault-columns-fault-repair', enabledColumnCount === 2 && faultEnabled && repairEnabled);

    if (faultEnabled) {
      const faultColumn = createRecordColumn(
        tr(`最近 ${FAULT_RECORD_LIMIT} 条设备异常`, `Latest ${FAULT_RECORD_LIMIT} device alarms`),
        tr('近 30 天 · 仅设备异常')
      );
      faultColumn.column.classList.add('sveav-fault-source-column');
      renderFaultRecordColumn(faultColumn.content, faultState, sn, panel);
      columns.append(faultColumn.column);
    }

    if (repairEnabled) {
      const repairColumn = createRecordColumn(
        tr('维保记录'),
        tr(`最近 ${REPAIR_RECORD_LIMIT} 条`, `Latest ${REPAIR_RECORD_LIMIT}`)
      );
      renderRepairRecordColumn(repairColumn.content, repairState, sn, panel);
      columns.append(repairColumn.column);
    }

    if (operationEnabled) {
      const operationColumn = createRecordColumn(
        tr('操作记录'),
        tr(`最近 ${OPERATION_RECORD_LIMIT} 条`, `Latest ${OPERATION_RECORD_LIMIT}`)
      );
      operationColumn.column.classList.add('sveav-operation-column');
      renderOperationRecordColumn(operationColumn.content, operationState, sn, panel);
      columns.append(operationColumn.column);
    }

    body.append(columns);
    panel.replaceChildren(header, body);
    syncRecordLayout(panel);
  }

  function updateFaultRecordsDisplay() {
    const faultEnabled = FEATURE_FLAGS.abnormalRecords;
    const repairEnabled = FEATURE_FLAGS.repairRecords;
    const operationEnabled = FEATURE_FLAGS.operationRecords;
    if (!faultEnabled && !repairEnabled && !operationEnabled) {
      document.querySelectorAll('.sveav-fault-records').forEach(panel => panel.remove());
      document.querySelectorAll('.sveav-fault-host').forEach(card => card.classList.remove('sveav-fault-host'));
      return;
    }

    const card = findFaultAlarmCard();
    if (!card) return;

    const sn = readDetailSnForFaultRecords(card);
    if (!isLikelySn(sn)) return;

    const panel = ensureFaultRecordPanel(card);
    if (!panel) return;
    const faultState = faultEnabled ? ensureFaultRecordState(sn) : null;
    const repairState = repairEnabled ? ensureRepairRecordState(sn) : null;
    const operationState = operationEnabled ? ensureOperationRecordState(sn) : null;
    renderFaultRecordPanel(panel, faultState, repairState, operationState, sn);
    syncRecordLayout(panel);
  }

  function applyAllMarks() {
    if (!document.documentElement) return;
    if (FEATURE_FLAGS.accessMarker) applyPalette();
    else restoreMarkedRows();
    updateMapSummaryDisplay();
    removeLegacyDetailOpenPortButton();
    if (FEATURE_FLAGS.networkLatency) updateNetworkLatencyDisplay();
    updateVideoMetricsDisplay();
    syncDeviceQuickControls();
    updateFaultRecordsDisplay();
    enhanceAlarmRecordListActions();
    if (FEATURE_FLAGS.videoPreview) {
      void applyPendingAlarmVideoSearch();
    } else {
      clearPendingAlarmVideoSearch();
    }

    // 每次渲染都按页面当前结果重新判断，不能依赖一次点击后的布尔状态。
    // 这样重复点击“异常”刷新、切换到所有设备或 VXE 复用节点时都不会误标。
    abnormalFilterActive = FEATURE_FLAGS.accessMarker
      ? detectAbnormalFilterFromPage()
      : false;
    if (FEATURE_FLAGS.accessMarker && abnormalFilterActive) reconcileManagedWatches();

    // 历史访问记录只在“异常”筛选结果中展示。切回普通设备列表时，
    // 立即移除页面上的颜色，但保留本地访问记录供下次异常列表使用。
    if (!FEATURE_FLAGS.accessMarker || !abnormalFilterActive) {
      restoreMarkedRows();
      syncWidgetVisibility();
      renderWidget();
      return;
    }

    // VXE 会在翻页和滚动时复用 tr/td 节点。先清理旧标记，再按当前结果
    // 中真正的设备数据行重新判断，避免新 SN 继承旧颜色或误标操作行。
    restoreMarkedRows();

    const markedSns = new Set();
    for (const row of visibleDeviceRows()) {
      const sn = normalizeSn(row.getAttribute('rowid'));
      if (!visited[sn] || !rowLooksAbnormal(row) || markedSns.has(sn)) continue;
      markedSns.add(sn);
      if (!managedWatches[sn]) rememberManagedWatch(sn);
      markRowsForSn(sn, row);
    }

    syncWidgetVisibility();
    renderWidget();
  }

  function scheduleApply() {
    if (applyScheduled) return;
    applyScheduled = true;
    window.requestAnimationFrame(() => {
      applyScheduled = false;
      applyAllMarks();
    });
  }

  function markVisited(sn, clickedAction) {
    if (!FEATURE_FLAGS.accessMarker) return;
    const normalized = normalizeSn(sn);
    if (!isLikelySn(normalized)) return;

    const now = new Date().toISOString();
    const previous = visited[normalized];
    visited[normalized] = {
      firstAt: previous && previous.firstAt ? previous.firstAt : now,
      lastAt: now,
      count: previous && Number.isFinite(previous.count) ? previous.count + 1 : 1
    };

    saveVisited();
    rememberManagedWatch(normalized);

    const row = findDeviceRowBySn(normalized);
    if (row) markRowsForSn(normalized, row);

    renderWidget();
    scheduleApply();
  }
  function setColor(color) {
    if (!Object.prototype.hasOwnProperty.call(PALETTES, color)) return;
    settings = { ...settings, color };
    saveSettings();
    applyPalette();
    scheduleApply();
    renderWidget();
  }

  function undoLatest() {
    const latest = sortedEntries()[0];
    if (!latest) return false;
    const sn = latest[0];
    delete visited[sn];
    delete managedWatches[sn];
    saveVisited();
    saveManagedWatches();
    scheduleApply();
    renderWidget();
    return true;
  }

  function clearAll() {
    visited = {};
    managedWatches = {};
    saveVisited();
    saveManagedWatches();
    scheduleApply();
    renderWidget();
  }

  function resetClearButton() {
    clearArmed = false;
    if (clearTimer) {
      window.clearTimeout(clearTimer);
      clearTimer = null;
    }

    if (!widgetShadow) return;
    const button = widgetShadow.getElementById('clearButton');
    if (!button) return;
    button.textContent = tr('清除全部');
    button.classList.remove('armed');
  }

  function createWidget() {
    if (widgetHost || !document.body) return;
    widgetHost = document.createElement('div');
    widgetHost.id = 'sveav-sn-marker-widget';
    widgetHost.style.cssText = 'all:initial;position:fixed;right:0;top:50%;bottom:auto;transform:translateY(-50%);z-index:2147483647;pointer-events:none;';
    widgetShadow = widgetHost.attachShadow({ mode: 'open' });
    widgetShadow.innerHTML = `
      <style>
        :host { all: initial; }
        * { box-sizing: border-box; }
        .wrap {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 7px;
          color: #172033;
          font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
          pointer-events: none;
        }
        .panel {
          width: 306px;
          pointer-events: auto;
          overflow: hidden;
          border: 1px solid rgba(216, 222, 232, 0.96);
          border-radius: 16px;
          background: rgba(255, 255, 255, 0.98);
          box-shadow: 0 18px 48px rgba(15, 23, 42, 0.22), 0 3px 10px rgba(15, 23, 42, 0.08);
          backdrop-filter: blur(16px);
        }
        .panel[hidden] { display: none; }
        .header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 13px 14px 11px;
          border-bottom: 1px solid #edf0f5;
        }
        .brand { display: flex; align-items: center; gap: 9px; }
        .brand-mark {
          display: grid;
          width: 34px;
          height: 34px;
          place-items: center;
          border-radius: 10px;
          background: linear-gradient(145deg, #7c3aed, #4f46e5);
          box-shadow: 0 5px 12px rgba(79, 70, 229, 0.23);
          color: #fff;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.05em;
        }
        .title { font-size: 14px; font-weight: 700; line-height: 1.3; }
        .subtitle { margin-top: 1px; color: #667085; font-size: 10px; }
        .header-actions { display: flex; align-items: center; gap: 5px; }
        .count-badge {
          min-width: 27px;
          padding: 3px 8px;
          border-radius: 999px;
          background: #ede9fe;
          color: #5b21b6;
          font-size: 11px;
          font-weight: 700;
          text-align: center;
        }
        .icon-button {
          display: grid;
          width: 26px;
          height: 26px;
          place-items: center;
          padding: 0;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: rgba(71, 84, 103, 0.58);
          cursor: pointer;
          font-size: 18px;
          line-height: 1;
        }
        .icon-button:hover { background: #f2f4f7; color: #344054; }
        .summary {
          display: grid;
          grid-template-columns: 80px 1fr;
          gap: 10px;
          margin: 11px 12px 0;
          padding: 10px;
          border: 1px solid #e8ebf1;
          border-radius: 12px;
          background: #fbfcfe;
        }
        .summary > div:first-child { padding-right: 8px; border-right: 1px solid #e8ebf1; }
        .label { display: block; color: #667085; font-size: 10px; }
        .count-value { display: block; margin-top: 1px; font-size: 23px; font-weight: 750; line-height: 1.2; }
        .recent-list { min-width: 0; }
        .recent-item { display: flex; align-items: baseline; justify-content: space-between; gap: 7px; padding: 2px 0; }
        .recent-item code {
          overflow: hidden;
          color: #344054;
          font: 600 10px/1.4 "Cascadia Mono", Consolas, monospace;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .recent-item span { flex: none; color: #667085; font-size: 9px; }
        .empty { padding-top: 5px; color: #667085; font-size: 10px; }
        .section { margin: 10px 12px 0; padding: 10px; border: 1px solid #e8ebf1; border-radius: 12px; }
        .section-title { margin-bottom: 8px; font-size: 11px; font-weight: 700; }
        .color-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
        .swatch {
          display: grid;
          gap: 4px;
          justify-items: center;
          padding: 7px 3px 6px;
          border: 1px solid #e5e9f0;
          border-radius: 9px;
          background: #f8fafc;
          color: #475467;
          cursor: pointer;
          transition: border-color 120ms ease, box-shadow 120ms ease, transform 120ms ease;
        }
        .swatch:hover { transform: translateY(-1px); }
        .swatch span { width: 17px; height: 17px; border-radius: 6px; box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.55); }
        .swatch em { font-size: 9px; font-style: normal; }
        .swatch[data-color="gray"] span { background: #667085; }
        .swatch[data-color="red"] span { background: #dc2626; }
        .swatch[data-color="blue"] span { background: #4d8bad; }
        .swatch[data-color="amber"] span { background: #c78620; }
        .swatch.selected {
          border-color: #8b5cf6;
          background: #f5f3ff;
          box-shadow: 0 0 0 2px rgba(124, 58, 237, 0.12);
          color: #5b21b6;
        }
        .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin: 10px 12px 0; }
        .action {
          min-height: 33px;
          padding: 6px 8px;
          border: 1px solid #e5e9f0;
          border-radius: 9px;
          background: #fff;
          color: #344054;
          cursor: pointer;
          font-family: inherit;
          font-size: 11px;
          font-weight: 600;
          line-height: 1.3;
        }
        .action:hover:not(:disabled) { background: #f8fafc; }
        .action:disabled { cursor: not-allowed; opacity: 0.42; }
        .action.danger { border-color: #fecdd3; background: #fff1f2; color: #be123c; }
        .action.danger:hover:not(:disabled), .action.danger.armed { background: #ffe4e6; }
        .note { margin: 9px 14px 12px; color: #7b8496; font-size: 9px; text-align: center; }
        .dock {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 6px;
          width: 22px;
          padding: 0;
          pointer-events: auto;
        }
        .launcher,
        .abnormal-jump {
          display: grid;
          width: 22px;
          min-width: 22px;
          min-height: 58px;
          height: 58px;
          max-height: 58px;
          box-sizing: border-box;
          place-items: center;
          padding: 5px 1px;
          border: 1px solid rgba(255, 255, 255, 0.30);
          border-right: 0;
          border-radius: 8px 0 0 8px;
          color: #fff;
          cursor: pointer;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
          font-size: 11px;
          font-weight: 700;
          line-height: 1.05;
          letter-spacing: 1px;
          text-orientation: mixed;
          writing-mode: vertical-rl;
          white-space: nowrap;
          opacity: 1;
          box-shadow: -3px 4px 12px rgba(15, 23, 42, 0.16);
          transition: filter 120ms ease, transform 120ms ease, box-shadow 120ms ease;
        }
        .launcher {
          background: #21875b;
        }
        .launcher:hover,
        .abnormal-jump:hover:not(:disabled) {
          filter: brightness(1.08);
          transform: translateX(-1px);
          box-shadow: -5px 6px 16px rgba(15, 23, 42, 0.22);
        }
        .launcher[hidden],
        .abnormal-jump[hidden] { display: none !important; }
        .launcher-count { display: none; }
        .abnormal-jump {
          background: #087cc4;
        }
        .abnormal-jump:disabled { cursor: wait; opacity: 0.9; }
        .abnormal-jump[data-state="busy"] { animation: jump-pulse 900ms ease-in-out infinite; }
        .abnormal-jump[data-state="success"] { background: #21875b; }
        .abnormal-jump[data-state="error"] { background: #b42318; }
        .abnormal-jump-icon,
        .abnormal-jump-copy small,
        .abnormal-jump-arrow { display: none; }
        .abnormal-jump-copy { display: block; }
        .abnormal-jump-copy strong { font: inherit; }
        @keyframes jump-pulse {
          0%, 100% { transform: scale(1); opacity: 0.85; }
          50% { transform: scale(1.06); opacity: 1; }
        }
      </style>
      <div class="wrap">
        <section id="panel" class="panel" hidden>
          <div class="header">
            <div class="brand">
              <div class="brand-mark">SN</div>
              <div>
                <div class="title">${tr('设备访问标记')}</div>
                <div class="subtitle">${tr('仅异常列表显示', 'Alarm list only')} · v${SCRIPT_VERSION}</div>
              </div>
            </div>
            <div class="header-actions">
              <span id="countBadge" class="count-badge">0</span>
              <button id="closeButton" class="icon-button" type="button" aria-label="${tr('关闭')}">×</button>
            </div>
          </div>
          <div class="summary">
            <div>
              <span class="label">${tr('已访问设备')}</span>
              <strong id="countValue" class="count-value">0</strong>
            </div>
            <div id="recentList" class="recent-list"></div>
          </div>
          <div class="section">
            <div class="section-title">${tr('标记颜色')}</div>
            <div class="color-grid" role="group" aria-label="${tr('选择标记颜色')}">
              <button class="swatch" type="button" data-color="gray"><span></span><em>${tr('灰色')}</em></button>
              <button class="swatch" type="button" data-color="red"><span></span><em>${tr('红色')}</em></button>
              <button class="swatch" type="button" data-color="blue"><span></span><em>${tr('蓝色')}</em></button>
              <button class="swatch" type="button" data-color="amber"><span></span><em>${tr('橙色')}</em></button>
            </div>
          </div>
          <div class="actions">
            <button id="undoButton" class="action" type="button">${tr('撤销最近一次')}</button>
            <button id="clearButton" class="action danger" type="button">${tr('清除全部')}</button>
          </div>
          <div class="note">${tr('仅异常列表显示 · 整行背景色 · v', 'Alarm list only · Full-row background · v')}${SCRIPT_VERSION}<br>${tr('数据只保存在当前浏览器，不修改服务器。', 'Stored only in this browser; server data is unchanged.')}</div>
        </section>
        <div class="dock">
          <button id="launcher" class="launcher" type="button" aria-label="${tr('打开设备访问标记面板')}" title="${tr('打开设备访问标记面板')}">
            <span class="launcher-label">${tr('访问标记', 'Marks')}</span>
            <span id="launcherCount" class="launcher-count">0</span>
          </button>
          <button id="abnormalJump" class="abnormal-jump" type="button" data-state="idle" aria-label="${tr('跳到异常列表并刷新')}" title="${tr('跳到异常列表并刷新')}">
            <span class="abnormal-jump-icon" aria-hidden="true">!</span>
            <span class="abnormal-jump-copy">
              <strong>${tr('异常列表')}</strong>
              <small id="abnormalJumpHint">${tr('一键跳转并刷新')}</small>
            </span>
            <span class="abnormal-jump-arrow" aria-hidden="true">›</span>
          </button>
        </div>
      </div>
    `;
    document.body.append(widgetHost);
    bindWidgetEvents();
  }

  function bindWidgetEvents() {
    if (!widgetShadow) return;
    const panel = widgetShadow.getElementById('panel');
    const launcher = widgetShadow.getElementById('launcher');
    const abnormalJump = widgetShadow.getElementById('abnormalJump');

    abnormalJump.addEventListener('click', (event) => {
      event.stopPropagation();
      requestAbnormalJump();
    });

    launcher.addEventListener('click', (event) => {
      event.stopPropagation();
      panelOpen = !panelOpen;
      renderWidget();
    });

    widgetShadow.getElementById('closeButton').addEventListener('click', (event) => {
      event.stopPropagation();
      panelOpen = false;
      renderWidget();
    });

    for (const swatch of widgetShadow.querySelectorAll('.swatch')) {
      swatch.addEventListener('click', (event) => {
        event.stopPropagation();
        setColor(swatch.dataset.color);
      });
    }

    widgetShadow.getElementById('undoButton').addEventListener('click', (event) => {
      event.stopPropagation();
      resetClearButton();
      undoLatest();
    });

    widgetShadow.getElementById('clearButton').addEventListener('click', (event) => {
      event.stopPropagation();
      const button = event.currentTarget;
      if (!clearArmed) {
        clearArmed = true;
        button.textContent = tr('再点一次确认');
        button.classList.add('armed');
        clearTimer = window.setTimeout(resetClearButton, 3500);
        return;
      }

      resetClearButton();
      clearAll();
    });

    panel.addEventListener('click', (event) => event.stopPropagation());
  }
  function renderWidget() {
    if (!widgetShadow) return;
    const panel = widgetShadow.getElementById('panel');
    const count = String(sortedEntries().length);
    panel.hidden = !panelOpen;
    widgetShadow.getElementById('countBadge').textContent = count;
    widgetShadow.getElementById('countValue').textContent = count;
    widgetShadow.getElementById('launcherCount').textContent = count;

    for (const swatch of widgetShadow.querySelectorAll('.swatch')) {
      const selected = swatch.dataset.color === settings.color;
      swatch.classList.toggle('selected', selected);
      swatch.setAttribute('aria-pressed', String(selected));
    }

    const entries = sortedEntries();
    const undoButton = widgetShadow.getElementById('undoButton');
    const clearButton = widgetShadow.getElementById('clearButton');
    undoButton.disabled = entries.length === 0;
    clearButton.disabled = entries.length === 0;
    if (entries.length === 0) resetClearButton();

    const recentList = widgetShadow.getElementById('recentList');
    recentList.replaceChildren();
    if (entries.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = tr('暂无访问标记');
      recentList.append(empty);
      return;
    }

    for (const [sn, entry] of entries.slice(0, 5)) {
      const item = document.createElement('div');
      item.className = 'recent-item';
      const code = document.createElement('code');
      code.textContent = sn;
      const time = document.createElement('span');
      time.textContent = tr(`${formatRecent(entry.lastAt)} · ${entry.count}次`, `${formatRecent(entry.lastAt)} · ${entry.count}×`);
      item.append(code, time);
      recentList.append(item);
    }
  }

  function syncWidgetVisibility() {
    if (!FEATURE_FLAGS.accessMarker && !FEATURE_FLAGS.abnormalJump) {
      if (widgetHost) widgetHost.remove();
      widgetHost = null;
      widgetShadow = null;
      panelOpen = false;
      return;
    }

    // “异常列表”按钮按开关固定显示；访问标记面板只在设备列表页展示。
    const markerToolsVisible = FEATURE_FLAGS.accessMarker
      && (forceWidgetVisible || hasDeviceManageAction());
    const jumpVisible = FEATURE_FLAGS.abnormalJump;
    createWidget();
    if (!widgetHost || !widgetShadow) return;

    const launcher = widgetShadow.getElementById('launcher');
    const abnormalJump = widgetShadow.getElementById('abnormalJump');
    if (launcher) launcher.hidden = !markerToolsVisible;
    if (abnormalJump) abnormalJump.hidden = !jumpVisible;
    widgetHost.style.display = markerToolsVisible || jumpVisible ? 'block' : 'none';
    if (!markerToolsVisible) panelOpen = false;
    renderWidget();
  }

  function readDetailSnForActions() {
    const urlSn = readDetailSnFromLocation();
    if (urlSn) return urlSn;

    const context = resolveDetailMapContext();
    if (context && isLikelySn(context.sn)) return context.sn;

    for (const item of document.querySelectorAll('.base-content .item')) {
      const label = item.querySelector(':scope > .label');
      if (!label || !nativeTextStartsWith(compactText(label), NATIVE_LABELS.deviceSn)) continue;
      const value = item.querySelector(':scope > .value');
      const match = String(value && value.textContent || '')
        .match(/[A-Z0-9][A-Z0-9._-]{6,63}/i);
      if (match) return normalizeSn(match[0]);
    }
    return '';
  }

  function readDeviceInfoField(fieldLabel) {
    const expected = String(fieldLabel || '').replace(/\s+/g, '');
    for (const item of document.querySelectorAll('.base-content .item, .device-info .item')) {
      const label = item.querySelector(':scope > .label, :scope > .item-label, :scope > .item-title');
      if (!label || !compactText(label).startsWith(expected)) continue;
      const value = item.querySelector(':scope > .value, :scope > .item-text');
      const result = normalizeSummaryText(value && (value.innerText || value.textContent || ''));
      if (result) return result;
    }
    return '';
  }

  function removeLegacyDetailOpenPortButton() {
    document.querySelectorAll('.sveav-detail-port-copy').forEach(button => button.remove());
  }

  async function postAlarmActionApi(path, body) {
    const token = readSessionToken();
    if (!token) throw new Error(tr('未找到登录凭证，请重新登录', 'Please sign in again; login credentials were not found'));
    const language = readSessionLanguage();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(`${APP_ORIGIN}${path}`, {
        method: 'POST',
        credentials: 'include',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json;charset=UTF-8',
          Authorization: token,
          language,
          'Accept-Language': language,
          'x-platform-header': PLATFORM_HEADER_VALUE
        },
        body: JSON.stringify(body)
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.msg || tr(`接口返回 ${response.status}`, `API returned ${response.status}`));
      const code = payload && payload.code;
      if (code !== undefined && code !== null && Number(code) !== 0 && Number(code) !== 200) {
        throw new Error(payload?.msg || tr('接口返回失败', 'API request failed'));
      }
      return payload && Object.prototype.hasOwnProperty.call(payload, 'data')
        ? payload.data
        : payload;
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error(tr('接口请求超时', 'API request timed out'));
      throw error;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function alarmPortFromDevice(value) {
    const sources = [value, value && value.data];
    for (const source of sources) {
      if (!source || typeof source !== 'object') continue;
      const raw = source.remoteSshPort ?? source.remoteAccessPort ?? source.sshPort;
      const port = Number(raw);
      if (Number.isInteger(port) && port > 0) return port;
    }
    return 0;
  }

  async function obtainAlarmRemoteAccessPort(sn) {
    const opened = await postAlarmActionApi(REMOTE_ACCESS_OPEN_API_PATH, { sn });
    const openedPort = Number(
      typeof opened === 'object'
        ? (opened?.port ?? opened?.remoteSshPort ?? opened?.remoteAccessPort ?? opened?.sshPort)
        : opened
    );
    if (Number.isInteger(openedPort) && openedPort > 0) return openedPort;

    for (let attempt = 0; attempt < ALARM_PORT_RETRY_COUNT; attempt += 1) {
      await delay(ALARM_PORT_RETRY_DELAY_MS);
      const device = await postAlarmActionApi(DEVICE_INFO_API_PATH, { deviceSn: sn });
      const port = alarmPortFromDevice(device);
      if (port) return port;
    }
    throw new Error(tr('设备未返回可用端口，可能处于离线状态', 'The device returned no usable port; it may be offline'));
  }

  async function copyAlarmText(text) {
    if (typeof GM_setClipboard === 'function') {
      try {
        GM_setClipboard(text, 'text');
        return;
      } catch {
        // Fall through to the browser clipboard APIs.
      }
    }
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return;
      } catch {
        // Fall through to the legacy copy command.
      }
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) throw new Error(tr('复制到剪贴板失败', 'Could not copy to the clipboard'));
  }

  function showAlarmActionToast(message) {
    document.querySelector('.sveav-alarm-toast')?.remove();
    const toast = document.createElement('div');
    toast.className = 'sveav-alarm-toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    window.setTimeout(() => toast.remove(), 4200);
  }

  async function handleFaultPortCopy(button, record, fallbackSn) {
    if (!FEATURE_FLAGS.portAlarmCopy || !record) return;
    const sn = normalizeSn(record.sn || fallbackSn || readDetailSnForActions());
    if (!isLikelySn(sn)) {
      showAlarmActionToast(tr('未识别到当前设备 SN，请稍后重试'));
      return;
    }

    const initialText = tr('开端口复制告警');
    button.disabled = true;
    button.classList.remove('sveav-fault-port-copy-success', 'sveav-fault-port-copy-error');
    button.textContent = tr('正在开端口…');
    try {
      const port = await obtainAlarmRemoteAccessPort(sn);
      const colon = pluginLocale === 'en-US' ? ': ' : '：';
      const currentAlarmText = [
        tr('当前告警', 'Current alarm'),
        `${tr('车机时间', 'Device time')}${colon}${record.warnTime || '-'}`,
        `${tr('记录信息', 'Record')}${colon}${record.warnDesc || '-'}`
      ].join(' · ');

      const text = tr(
        `欧服 SN ${sn} · 端口 ${port} · ${currentAlarmText}`,
        `EU server SN ${sn} · Port ${port} · ${currentAlarmText}`
      );
      await copyAlarmText(text);
      button.classList.add('sveav-fault-port-copy-success');
      button.textContent = tr('已复制 ✓');
      showAlarmActionToast(text);
    } catch (error) {
      console.error('[SVEAV Fault Port Copy]', error);
      button.classList.add('sveav-fault-port-copy-error');
      button.textContent = tr('失败，点击重试');
      showAlarmActionToast(tr(`端口或复制失败：${error?.message || error}`, `Port opening or copy failed: ${error?.message || error}`));
    } finally {
      window.setTimeout(() => {
        if (!button.isConnected) return;
        button.disabled = false;
        button.classList.remove('sveav-fault-port-copy-success', 'sveav-fault-port-copy-error');
        button.textContent = initialText;
      }, 2200);
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const action = target && target.closest('button, a, [role="button"]');

    if (isAbnormalFilterAction(action)) {
      // “异常：N”是筛选/刷新按钮，不是开关。重复点击也必须保持标记启用。
      abnormalFilterActive = true;
      scheduleApply();
      renderWidget();
      return;
    }

    if (!isDeviceManageAction(action)) return;

    const actionRow = action.closest('tr[rowid]');
    if (!actionRow) return;

    const sn = normalizeSn(actionRow.getAttribute('rowid'));
    if (!isLikelySn(sn)) return;

    const deviceRow = findDeviceRowBySn(sn);
    if (!deviceRow) return;

    // 国家信息只在真实点击“设备管理”时捕获；地图名称和节点数字由详情
    // iframe 加载后补全。这个动作独立于异常列表着色。
    rememberDeviceMapClick(sn, deviceRow);

    // 普通“所有设备”列表中的访问不记入异常标记；只有异常筛选列表才记录。
    if (!abnormalFilterActive || !rowLooksAbnormal(deviceRow)) return;

    markVisited(sn, action);
  }, true);

  gm.addStyle(`
    html tr.sveav-sn-visited,
    html tr.sveav-sn-visited > td {
      background: var(--sveav-marker-bg, rgba(71, 84, 103, 0.16)) !important;
    }
    html .sveav-map-summary {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      margin-left: 12px;
      padding: 3px 9px;
      border: 1px solid #cfe4f1;
      border-radius: 999px;
      background: #eef8fd;
      color: #24536b;
      font-size: 12px;
      font-weight: 500;
      line-height: 1.55;
      vertical-align: middle;
      white-space: nowrap;
    }
    html .sveav-map-summary strong { font-weight: 700; }
    html .sveav-map-summary.sveav-map-summary-fallback {
      display: flex;
      width: max-content;
      max-width: calc(100% - 20px);
      margin: 8px 10px 10px;
    }
    html .sveav-map-summary[hidden] { display: none !important; }
    html .sveav-network-latency {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      margin-left: 14px;
      padding: 5px 11px;
      border: 1px solid rgba(25, 143, 94, .22);
      border-radius: 999px;
      background: rgba(25, 143, 94, .10);
      box-shadow: inset 0 1px 0 rgba(255, 255, 255, .65), 0 2px 6px rgba(28, 90, 67, .06);
      color: #355e50;
      font-family: inherit;
      font-size: 12px;
      font-weight: 650;
      line-height: 18px;
      vertical-align: middle;
      white-space: nowrap;
    }
    html .sveav-network-latency-value {
      color: #0b8a58;
      font-family: inherit;
      font-size: 12px;
      font-weight: 650;
      line-height: 18px;
    }
    html .sveav-network-latency.sveav-latency-green {
      border-color: rgba(22, 163, 74, .35);
      background: rgba(34, 197, 94, .13);
      color: #166534;
    }
    html .sveav-network-latency.sveav-latency-green .sveav-network-latency-value {
      color: #15803d;
    }
    html .sveav-network-latency.sveav-latency-yellow {
      border-color: rgba(202, 138, 4, .38);
      background: rgba(250, 204, 21, .18);
      color: #854d0e;
    }
    html .sveav-network-latency.sveav-latency-yellow .sveav-network-latency-value {
      color: #a16207;
    }
    html .sveav-network-latency.sveav-latency-red {
      border-color: rgba(220, 38, 38, .36);
      background: rgba(248, 113, 113, .16);
      color: #991b1b;
    }
    html .sveav-network-latency.sveav-latency-red .sveav-network-latency-value {
      color: #b91c1c;
    }
    html .sveav-network-latency-empty {
      border-color: rgba(102, 122, 138, .18);
      background: rgba(102, 122, 138, .07);
      color: #6f7f8b;
    }
    html .sveav-network-latency-empty .sveav-network-latency-value {
      color: #7d8b95;
    }
    html .sveav-device-quick-controls {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      margin: 0 0 0 6px;
      vertical-align: middle;
      white-space: nowrap;
    }
    html .sveav-device-control {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 30px;
      padding: 4px 10px;
      border: 1px solid rgba(100, 116, 139, .28);
      border-radius: 999px;
      background: rgba(100, 116, 139, .08);
      color: #526272;
      font-size: 12px;
      font-weight: 650;
      line-height: 18px;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
    }
    html .sveav-device-control:hover:not(:disabled) {
      border-color: rgba(37, 99, 235, .46);
      background: rgba(37, 99, 235, .10);
      color: #1d4ed8;
    }
    html .sveav-device-control:disabled {
      cursor: wait;
      opacity: .68;
    }
    html .sveav-device-control-on {
      border-color: rgba(22, 163, 74, .34);
      background: rgba(34, 197, 94, .13);
      color: #166534;
    }
    html .sveav-device-control-off {
      border-color: rgba(100, 116, 139, .28);
      background: rgba(100, 116, 139, .08);
      color: #526272;
    }
    html .sveav-device-control-pending {
      border-color: rgba(202, 138, 4, .32);
      background: rgba(250, 204, 21, .13);
      color: #854d0e;
    }
    html .sveav-device-control-error {
      border-color: rgba(220, 38, 38, .35);
      background: rgba(248, 113, 113, .13);
      color: #991b1b;
    }
    html .sveav-fault-records {
      position: static !important;
      inset: auto !important;
      z-index: auto !important;
      box-sizing: border-box;
      display: block;
      width: 100%;
      max-width: 100%;
      min-width: 0;
      min-height: 40px;
      margin: 8px 0 0;
      padding: 9px 11px 10px;
      border: 1px solid rgba(167, 196, 218, .66);
      border-radius: 8px;
      background: #f7fbfe;
      box-shadow: none;
      color: #253b50;
      font-size: 10px;
      line-height: 1.32;
      opacity: 1;
      pointer-events: auto;
    }
    html .sveav-fault-header {
      display: flex;
      align-items: center;
      justify-content: flex-start;
      width: 100%;
      gap: 6px;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      color: #1f4260;
      cursor: pointer;
      font: inherit;
      text-align: left;
    }
    html .sveav-fault-header:hover strong { color: #0f5f8d; }
    html .sveav-fault-header[aria-expanded="true"] { margin-bottom: 3px; }
    html .sveav-fault-header strong { font-size: 11px; }
    html .sveav-fault-chevron {
      flex: none;
      margin-left: auto;
      color: #4f7894;
      font-size: 12px;
      line-height: 1;
      transition: transform 140ms ease;
    }
    html .sveav-fault-header[aria-expanded="true"] .sveav-fault-chevron { transform: rotate(90deg); }
    html .sveav-fault-scope {
      padding: 1px 5px;
      border-radius: 999px;
      background: rgba(224, 238, 248, .72);
      color: #3c6f8f;
      font-size: 9px;
      white-space: nowrap;
    }
    html .sveav-fault-body {
      display: grid;
      gap: 3px;
    }
    html .sveav-fault-body[hidden] { display: none !important; }
    html .sveav-fault-columns {
      display: grid;
      grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
      align-items: stretch;
      gap: 8px;
      min-width: 0;
    }
    html .sveav-fault-columns-single {
      grid-template-columns: minmax(0, 1fr);
    }
    html .sveav-fault-columns-triple {
      grid-template-columns: minmax(0, 1.45fr) minmax(0, .62fr) minmax(0, 1.28fr);
    }
    html .sveav-fault-columns-fault-repair {
      grid-template-columns: minmax(0, 1.75fr) minmax(0, .68fr);
    }
    html .sveav-fault-column {
      display: grid;
      align-content: start;
      gap: 3px;
      min-width: 0;
      padding: 4px 5px 5px;
      border: 1px solid rgba(211, 225, 236, .72);
      border-radius: 6px;
      background: rgba(255, 255, 255, .34);
    }
    html .sveav-fault-column-heading {
      display: flex;
      align-items: center;
      gap: 5px;
      min-width: 0;
      padding: 0 1px 3px;
      border-bottom: 1px solid rgba(217, 229, 238, .78);
      color: #2a506c;
    }
    html .sveav-fault-column-heading strong {
      min-width: 0;
      font-size: 10px;
      font-weight: 700;
      line-height: 1.25;
    }
    html .sveav-fault-column-scope {
      flex: 0 0 auto;
      margin-left: auto;
      padding: 1px 4px;
      border-radius: 999px;
      background: rgba(224, 238, 248, .58);
      color: #517691;
      font-size: 8px;
      white-space: nowrap;
    }
    html .sveav-fault-column-content {
      display: grid;
      gap: 3px;
      min-width: 0;
    }
    html .sveav-fault-column-message {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 20px;
      padding: 2px 3px;
      color: #5d7487;
    }
    html .sveav-repair-item,
    html .sveav-operation-item {
      min-width: 0;
      padding: 3px 6px 4px;
      border: 1px solid rgba(220, 232, 241, .76);
      border-radius: 5px;
      background: rgba(255, 255, 255, .54);
    }
    html .sveav-repair-fields,
    html .sveav-operation-fields { min-width: 0; }
    html .sveav-fault-source-column {
      grid-template-rows: auto minmax(0, 1fr);
      overflow: hidden;
    }
    html .sveav-fault-source-column .sveav-fault-column-content {
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      align-content: start;
      grid-auto-rows: max-content;
      scrollbar-width: thin;
      scrollbar-color: rgba(92, 132, 160, .45) transparent;
      overscroll-behavior: contain;
    }
    html .sveav-fault-source-column .sveav-fault-column-content::-webkit-scrollbar {
      width: 5px;
    }
    html .sveav-fault-source-column .sveav-fault-column-content::-webkit-scrollbar-thumb {
      border-radius: 999px;
      background: rgba(92, 132, 160, .38);
    }
    html .sveav-operation-column {
      grid-template-rows: auto minmax(0, 1fr);
      align-content: stretch;
      overflow: hidden;
    }
    html .sveav-operation-column .sveav-fault-column-content {
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
      align-content: start;
      grid-auto-rows: max-content;
      scrollbar-width: thin;
      scrollbar-color: rgba(92, 132, 160, .45) transparent;
      overscroll-behavior: contain;
    }
    html .sveav-operation-column .sveav-fault-column-content::-webkit-scrollbar {
      width: 5px;
    }
    html .sveav-operation-column .sveav-fault-column-content::-webkit-scrollbar-thumb {
      border-radius: 999px;
      background: rgba(92, 132, 160, .38);
    }
    html .sveav-operation-item {
      padding: 3px 5px;
      overflow: hidden;
    }
    html .sveav-operation-fields {
      display: grid;
      gap: 1px;
      min-width: 0;
      overflow: hidden;
    }
    html .sveav-operation-line {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      align-items: baseline;
      column-gap: 6px;
      min-width: 0;
      overflow: hidden;
      white-space: nowrap;
    }
    html .sveav-operation-pair {
      display: flex;
      align-items: baseline;
      min-width: 0;
    }
    html .sveav-operation-pair-time,
    html .sveav-operation-pair-user,
    html .sveav-operation-pair-module,
    html .sveav-operation-pair-description {
      min-width: 0;
      max-width: none;
    }
    html .sveav-operation-pair .sveav-fault-label {
      white-space: nowrap;
    }
    html .sveav-operation-value {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    html .sveav-fault-item {
      display: grid;
      grid-template-columns: 16px minmax(0, 1fr) auto;
      gap: 5px;
      align-items: start;
      padding: 3px 6px 4px;
      border: 1px solid rgba(220, 232, 241, .76);
      border-radius: 5px;
      background: rgba(255, 255, 255, .54);
    }
    html .sveav-fault-item-location-group {
      border-color: var(--sveav-location-border) !important;
      background: var(--sveav-location-bg) !important;
      box-shadow: inset 3px 0 0 var(--sveav-location-accent);
    }
    html .sveav-fault-item-no-video {
      grid-template-columns: 16px minmax(0, 1fr);
    }
    html .sveav-fault-item-location-group .sveav-fault-number {
      background: var(--sveav-location-number-bg);
      color: var(--sveav-location-number-color);
    }
    html .sveav-fault-number {
      display: inline-grid;
      place-items: center;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: rgba(228, 240, 248, .82);
      color: #35627e;
      font-size: 9px;
      font-weight: 700;
      line-height: 1;
    }
    html .sveav-fault-fields { min-width: 0; }
    html .sveav-fault-actions {
      display: flex;
      flex-direction: row;
      gap: 4px;
      align-items: center;
      align-self: center;
      flex: 0 0 auto;
    }
    html .sveav-fault-action {
      flex: 0 0 auto;
      padding: 2px 5px;
      border: 1px solid rgba(102, 154, 185, .52);
      border-radius: 4px;
      background: rgba(230, 244, 252, .82);
      color: #356982;
      font: 600 9px/1.35 "Microsoft YaHei", sans-serif;
      white-space: nowrap;
      cursor: pointer;
    }
    html .sveav-fault-port-copy {
      border-color: rgba(58, 126, 182, .56);
      background: rgba(229, 243, 255, .92);
      color: #245d8d;
    }
    html .sveav-fault-location {
      border-color: rgba(206, 151, 69, .56);
      background: rgba(255, 247, 230, .9);
      color: #8a5a18;
    }
    html .sveav-fault-action:hover {
      border-color: rgba(67, 133, 169, .8);
      background: rgba(216, 239, 251, .96);
    }
    html .sveav-fault-port-copy:hover {
      border-color: rgba(36, 111, 169, .86);
      background: rgba(211, 235, 253, .98);
    }
    html .sveav-fault-location:hover {
      border-color: rgba(190, 128, 36, .8);
      background: rgba(255, 240, 207, .98);
    }
    html .sveav-fault-port-copy.sveav-fault-port-copy-success {
      border-color: rgba(22, 163, 74, .72);
      background: rgba(225, 248, 233, .96);
      color: #15803d;
    }
    html .sveav-fault-port-copy.sveav-fault-port-copy-error {
      border-color: rgba(220, 38, 38, .64);
      background: rgba(255, 235, 235, .96);
      color: #b91c1c;
    }
    html .sveav-alarm-time-cell .vxe-cell {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 7px;
      padding: 3px 0;
    }
    html .sveav-alarm-operation-header .vxe-cell {
      white-space: nowrap;
    }
    html .sveav-alarm-operation-cell .vxe-cell {
      display: flex;
      align-items: center;
      padding: 3px 0;
      overflow: visible;
    }
    html .sveav-alarm-operation-actions {
      display: inline-flex;
      flex: 0 0 auto;
      align-items: center;
      gap: 4px;
    }
    html .sveav-alarm-row-action {
      height: 22px;
      padding: 0 7px;
      border: 1px solid rgba(135, 156, 176, .5);
      border-radius: 6px;
      background: rgba(248, 251, 253, .96);
      color: #45657c;
      font: 600 10px/20px "Microsoft YaHei", "Segoe UI", sans-serif;
      white-space: nowrap;
      cursor: pointer;
      transition: border-color .14s ease, background-color .14s ease, color .14s ease;
    }
    html .sveav-alarm-row-action-video {
      border-color: rgba(62, 132, 180, .48);
      background: rgba(234, 246, 255, .96);
      color: #24648f;
    }
    html .sveav-alarm-row-action-port {
      border-color: rgba(189, 139, 62, .46);
      background: rgba(255, 249, 236, .96);
      color: #875c1e;
    }
    html .sveav-alarm-row-action:hover:not(:disabled) {
      border-color: rgba(62, 132, 180, .78);
      background: #fff;
      color: #174f76;
    }
    html .sveav-alarm-row-action-port:hover:not(:disabled) {
      border-color: rgba(189, 139, 62, .76);
      color: #6d4915;
    }
    html .sveav-alarm-row-action:disabled {
      cursor: wait;
      opacity: .6;
    }
    html .sveav-alarm-time-value {
      color: #334e63;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
      white-space: nowrap;
    }
    html .sveav-fault-action:disabled {
      opacity: .62;
      cursor: wait;
    }
    html .sveav-location-modal {
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      font-family: "Microsoft YaHei", system-ui, sans-serif;
    }
    html .sveav-location-dialog {
      position: absolute;
      inset: 0;
      overflow: hidden;
      background: rgba(15, 29, 43, .38);
    }
    html .sveav-location-frame {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      border: 0;
      background: transparent;
      visibility: hidden;
      opacity: 0;
    }
    html .sveav-location-frame.is-ready {
      visibility: visible;
      opacity: 1;
    }
    html .sveav-location-loading[hidden] {
      display: none !important;
    }
    html .sveav-location-loading {
      position: absolute;
      left: 50%;
      top: 50%;
      z-index: 2;
      display: grid;
      gap: 8px;
      width: min(430px, calc(100vw - 36px));
      padding: 22px 26px;
      border: 1px solid rgba(255, 255, 255, .7);
      border-radius: 12px;
      background: rgba(255, 255, 255, .95);
      color: #345269;
      text-align: center;
      transform: translate(-50%, -50%);
      box-shadow: 0 18px 55px rgba(9, 28, 43, .28);
    }
    html .sveav-location-loading strong {
      color: #203f57;
      font-size: 15px;
    }
    html .sveav-location-loading span {
      font-size: 12px;
      line-height: 1.65;
    }
    html .sveav-location-loading-error strong { color: #a33b32; }
    html .sveav-location-loading-error span { color: #8a433d; }
    html .sveav-location-close {
      position: absolute;
      top: 14px;
      right: 18px;
      z-index: 3;
      padding: 7px 14px;
      border: 1px solid rgba(255, 255, 255, .72);
      border-radius: 7px;
      background: rgba(22, 48, 67, .9);
      color: #fff;
      font: 600 12px/1.2 "Microsoft YaHei", sans-serif;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(5, 24, 38, .25);
    }
    html .sveav-location-close:hover { background: rgba(18, 74, 105, .96); }
    html .sveav-location-dialog.is-ready > .sveav-location-close { display: none !important; }
    html .sveav-fault-line {
      display: flex;
      align-items: baseline;
      min-width: 0;
    }
    html .sveav-fault-label {
      flex: 0 0 auto;
      color: #60798d;
      font-weight: 600;
    }
    html .sveav-fault-value {
      min-width: 0;
      color: #22394d;
      overflow-wrap: anywhere;
    }
    html .sveav-fault-line-device-time > .sveav-fault-label,
    html .sveav-fault-line-device-time > .sveav-fault-value {
      color: #1769aa;
      font-weight: 700;
    }
    html .sveav-fault-china-time {
      margin-left: 8px;
      color: #526b7f;
      font-weight: 400;
      white-space: nowrap;
    }
    html .sveav-fault-message {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 20px;
      color: #5d7487;
    }
    html .sveav-fault-error { color: #9b3d36; }
    html .sveav-fault-retry {
      flex: 0 0 auto;
      padding: 1px 7px;
      border: 1px solid #d7a39e;
      border-radius: 5px;
      background: rgba(255, 255, 255, .72);
      color: #9b3d36;
      font-size: 9px;
      cursor: pointer;
    }
    html .sveav-fault-retry:hover { background: rgba(255, 244, 242, .9); }
  `);


  gm.addStyle(`
    html .sveav-detail-port-copy {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-left: 10px;
      padding: 3px 10px;
      border: 1px solid rgba(36, 99, 235, .45);
      border-radius: 6px;
      background: rgba(36, 99, 235, .10);
      color: #1d4ed8;
      font-size: 12px;
      font-weight: 600;
      line-height: 18px;
      vertical-align: middle;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease;
    }
    html .sveav-detail-port-copy:hover {
      border-color: #2463eb;
      background: rgba(36, 99, 235, .18);
    }
    html .sveav-detail-port-copy:disabled {
      cursor: wait;
      opacity: .78;
    }
    html .sveav-detail-port-copy.sveav-detail-port-copy-success {
      border-color: #16a34a;
      background: rgba(22, 163, 74, .14);
      color: #15803d;
    }
    html .sveav-detail-port-copy.sveav-detail-port-copy-error {
      border-color: #dc2626;
      background: rgba(220, 38, 38, .12);
      color: #b91c1c;
    }
    html .sveav-video-modal {
      position: fixed;
      inset: 0;
      z-index: 2147483646;
      display: grid;
      place-items: center;
      padding: 20px;
      background: rgba(15, 29, 43, .54);
      font-family: "Microsoft YaHei", system-ui, sans-serif;
      backdrop-filter: blur(2px);
    }
    html .sveav-video-dialog {
      width: min(900px, 94vw);
      max-height: 92vh;
      overflow: hidden;
      border: 1px solid rgba(184, 207, 224, .96);
      border-radius: 10px;
      background: #f8fbfd;
      box-shadow: 0 22px 58px rgba(9, 26, 42, .34);
    }
    html .sveav-video-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      padding: 8px 10px 8px 14px;
      border-bottom: 1px solid #dce8f1;
      background: rgba(238, 247, 252, .96);
    }
    html .sveav-video-heading {
      display: flex;
      align-items: baseline;
      gap: 8px;
      min-width: 0;
    }
    html .sveav-video-heading strong {
      flex: 0 0 auto;
      color: #21465f;
      font-size: 13px;
      line-height: 1.4;
    }
    html .sveav-video-context {
      min-width: 0;
      color: #5d788c;
      font-size: 10px;
      line-height: 1.4;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    html .sveav-video-counter {
      flex: 0 0 auto;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(37, 99, 235, .1);
      color: #315d8a;
      font-size: 10px;
      font-weight: 700;
      line-height: 1.4;
    }
    html .sveav-video-counter[hidden] { display: none !important; }
    html .sveav-video-close {
      flex: 0 0 auto;
      padding: 3px 9px;
      border: 1px solid rgba(113, 147, 170, .5);
      border-radius: 5px;
      background: rgba(255, 255, 255, .72);
      color: #46667c;
      font: 600 11px/1.4 "Microsoft YaHei", sans-serif;
      cursor: pointer;
    }
    html .sveav-video-close:hover { background: #fff; border-color: #668da6; }
    html .sveav-video-body { padding: 10px; }
    html .sveav-video-status {
      margin: 0 2px 8px;
      color: #536f84;
      font-size: 11px;
      line-height: 1.5;
      overflow-wrap: anywhere;
    }
    html .sveav-video-status[hidden] { display: none !important; }
    html .sveav-video-status-error { color: #a64238; }
    html .sveav-video-stage {
      position: relative;
      display: grid;
      place-items: center;
      min-height: 220px;
      overflow: hidden;
      border-radius: 7px;
      background: #101820;
      touch-action: pan-y;
      user-select: none;
    }
    html .sveav-video-stage[hidden] { display: none !important; }
    html .sveav-video-player {
      display: block;
      width: 100%;
      max-height: min(64vh, 620px);
      aspect-ratio: 16 / 9;
      object-fit: contain;
      background: #000;
    }
    html .sveav-video-arrow {
      position: absolute;
      top: 50%;
      z-index: 3;
      display: grid;
      place-items: center;
      width: 42px;
      height: 58px;
      transform: translateY(-50%);
      border: 1px solid rgba(255, 255, 255, .42);
      border-radius: 9px;
      background: rgba(7, 19, 29, .6);
      color: #fff;
      font: 500 38px/1 Arial, sans-serif;
      cursor: pointer;
      opacity: .72;
      backdrop-filter: blur(3px);
      transition: opacity .16s ease, background .16s ease;
    }
    html .sveav-video-arrow:hover {
      opacity: 1;
      background: rgba(15, 55, 81, .86);
    }
    html .sveav-video-arrow:focus-visible { outline: 2px solid #93c5fd; outline-offset: 2px; }
    html .sveav-video-arrow-prev { left: 10px; }
    html .sveav-video-arrow-next { right: 10px; }
    html .sveav-video-arrow[hidden] { display: none !important; }
    html .sveav-video-nav {
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      min-height: 28px;
      margin-top: 9px;
      padding-right: 92px;
      color: #5b7487;
      font-size: 11px;
    }
    html .sveav-video-nav[hidden] { display: none !important; }
    html .sveav-video-nav button {
      padding: 4px 10px;
      border: 1px solid rgba(113, 147, 170, .5);
      border-radius: 6px;
      background: rgba(255, 255, 255, .8);
      color: #365a73;
      font: 600 11px/1.4 "Microsoft YaHei", sans-serif;
      cursor: pointer;
    }
    html .sveav-video-nav button:hover { background: #fff; border-color: #668da6; }
    html .sveav-video-nav-counter { min-width: 42px; text-align: center; font-weight: 700; color: #315d8a; }
    html .sveav-video-nav-counter[hidden],
    html .sveav-video-nav-hint[hidden],
    html .sveav-video-nav button[hidden] { display: none !important; }
    html .sveav-video-nav-hint { color: #7a8f9f; }
    html .sveav-video-nav .sveav-video-download {
      position: absolute;
      right: 0;
      top: 50%;
      transform: translateY(-50%);
      border-color: rgba(37, 99, 235, .45);
      background: rgba(37, 99, 235, .10);
      color: #1d4ed8;
    }
    html .sveav-video-nav .sveav-video-download:hover { background: rgba(37, 99, 235, .18); border-color: #2463eb; }
    html .sveav-video-nav .sveav-video-download:disabled { cursor: wait; opacity: .6; }
    html .sveav-video-play-fallback {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgba(6, 14, 22, .42);
    }
    html .sveav-video-play-fallback[hidden] { display: none !important; }
    html .sveav-video-play-fallback button {
      padding: 10px 20px;
      border: 1px solid rgba(255, 255, 255, .68);
      border-radius: 999px;
      background: rgba(27, 57, 78, .9);
      color: #fff;
      font: 700 14px/1.4 "Microsoft YaHei", sans-serif;
      cursor: pointer;
      box-shadow: 0 6px 20px rgba(0, 0, 0, .3);
    }
    html .sveav-video-play-fallback button:hover { background: rgba(28, 78, 109, .96); }
    html .sveav-video-play-fallback button:disabled { opacity: .7; cursor: wait; }    html .sveav-alarm-toast {
      position: fixed;
      left: 50%;
      bottom: 22px;
      z-index: 2147483647;
      max-width: min(720px, calc(100vw - 30px));
      padding: 10px 16px;
      border: 1px solid rgba(255, 255, 255, .35);
      border-radius: 9px;
      background: rgba(23, 32, 46, .92);
      color: #fff;
      font-size: 13px;
      line-height: 1.5;
      text-align: center;
      overflow-wrap: anywhere;
      transform: translateX(-50%);
      box-shadow: 0 8px 24px rgba(0, 0, 0, .22);
      pointer-events: none;
    }
    html .sveav-video-metrics {
      position: absolute;
      z-index: 2147483000;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      box-sizing: border-box;
      width: max-content;
      min-width: 0;
      max-width: calc(100vw - 16px);
      padding: 3px 9px;
      overflow: hidden;
      border: 1px solid rgba(104, 132, 156, .24);
      border-radius: 8px;
      background: rgba(247, 250, 253, .94);
      color: #526577;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      line-height: 18px;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: 0 2px 8px rgba(30, 64, 175, .08);
    }
    html .sveav-video-metrics-status {
      flex: 0 0 82px;
      width: 82px;
      padding: 1px 7px;
      overflow: hidden;
      border-radius: 999px;
      background: rgba(100, 116, 139, .10);
      color: #64748b;
      font-weight: 700;
      text-align: center;
      text-overflow: ellipsis;
    }
    html .sveav-video-metrics-status[data-state="normal"] {
      background: rgba(34, 197, 94, .13);
      color: #15803d;
    }
    html .sveav-video-metrics-status[data-state="unstable"] {
      background: rgba(245, 158, 11, .16);
      color: #a16207;
    }
    html .sveav-video-metrics-status[data-state="stalled"] {
      background: rgba(239, 68, 68, .14);
      color: #b91c1c;
    }
    html .sveav-video-metrics-item {
      flex: 0 0 auto;
      color: #5f7080;
    }
    html .sveav-video-metrics-item + .sveav-video-metrics-item::before {
      content: "·";
      margin-right: 8px;
      color: rgba(100, 116, 139, .55);
    }
    html .sveav-video-metrics-value {
      display: inline-block;
      width: 62px;
      color: #34495c;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      text-align: right;
    }
    html .sveav-video-metrics-value[data-field="fps"] { width: 54px; }
    html .sveav-video-metrics-value.sveav-video-fps-green { color: #15803d; }
    html .sveav-video-metrics-value.sveav-video-fps-yellow { color: #b45309; }
    html .sveav-video-metrics-value.sveav-video-fps-red { color: #dc2626; }
  `);

  const observer = new MutationObserver(() => scheduleApply());
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['rowid', 'class', 'style', 'hidden']
  });

  window.addEventListener('popstate', () => scheduleApply());
  window.addEventListener('hashchange', () => scheduleApply());
  window.addEventListener('resize', () => {
    repositionVideoMetricsPanelNow();
    scheduleApply();
  }, { passive: true });
  document.addEventListener('scroll', () => {
    // The metrics panel is inside the same positioned container as the camera
    // controls, so native scrolling moves both together. Keep only the normal
    // table reconciliation here; never recalculate the panel from the viewport.
    scheduleApply();
  }, true);
  gm.addValueChangeListener(KEYS.visited, (_name, _oldValue, newValue) => {
    visited = normalizeVisited(newValue);
    scheduleApply();
    renderWidget();
  });

  gm.addValueChangeListener(KEYS.settings, (_name, _oldValue, newValue) => {
    settings = normalizeSettings(newValue);
    applyPalette();
    scheduleApply();
    renderWidget();
  });

  gm.addValueChangeListener(KEYS.managed, (_name, _oldValue, newValue) => {
    managedWatches = normalizeManagedWatches(newValue);
    scheduleApply();
  });

  gm.addValueChangeListener(KEYS.mapSummaries, (_name, _oldValue, newValue) => {
    mapSummaries = normalizeMapSummaries(newValue);
    scheduleApply();
  });

  gm.addValueChangeListener(KEYS.pendingMapSummary, (_name, _oldValue, newValue) => {
    pendingMapSummary = normalizePendingMapSummary(newValue);
    scheduleApply();
  });

  gm.addValueChangeListener(KEYS.networkLatencies, (_name, _oldValue, newValue) => {
    networkLatencies = normalizeNetworkLatencies(newValue);
    scheduleApply();
  });

  if (FEATURE_FLAGS.abnormalJump) {
    gm.registerMenuCommand(tr('跳到异常列表', 'Jump to alarm list'), () => {
      requestAbnormalJump();
    });
  }

  if (FEATURE_FLAGS.accessMarker) {
    gm.registerMenuCommand(tr('打开 SN 访问标记面板', 'Open device access marker panel'), () => {
      forceWidgetVisible = true;
      createWidget();
      syncWidgetVisibility();
      panelOpen = true;
      renderWidget();
    });

    gm.registerMenuCommand(tr('撤销最近一次 SN 标记', 'Undo latest device mark'), () => {
      undoLatest();
    });

    gm.registerMenuCommand(tr('清除全部 SN 标记', 'Clear all device marks'), () => {
      if (window.confirm(tr('确定清除全部设备 SN 访问标记吗？', 'Clear all device access marks?'))) clearAll();
    });
  }

  abnormalFilterActive = detectAbnormalFilterFromPage();
  applyAllMarks();

  // Refresh the detail-page latency value every five seconds while the remote
  // control tab is active. The API helper de-duplicates overlapping requests.
  if (FEATURE_FLAGS.networkLatency) {
    window.setInterval(() => {
      updateNetworkLatencyDisplay();
    }, NETWORK_LATENCY_REFRESH_MS);
  }

  // Recalculate FPS, silence state and frame gaps even when the stream stops
  // producing src mutations. The lightweight UI is removed outside remote control.
  if (FEATURE_FLAGS.videoMetrics) {
    window.setInterval(() => {
      updateVideoMetricsDisplay();
    }, VIDEO_METRICS_REFRESH_MS);
  }

  if (FEATURE_FLAGS.abnormalJump && readPendingJump()) {
    window.setTimeout(() => {
      if (readPendingJump()) requestAbnormalJump();
    }, 0);
  }
})();






