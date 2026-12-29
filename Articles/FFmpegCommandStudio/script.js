/* ==========================================================================
   FFmpeg Command Studio — Логика генератора команд, цветов и 5.1/7.1 звука
   ========================================================================== */
(function () {
  'use strict';

  // -----------------------------
  // 1. Справочник профилей звука (включая 5.1 и 7.1)
  // -----------------------------
  const AUDIO_CODEC_PRESETS = {
    eac3: {
      ext: 'eac3',
      maxChannels: 6,
      defaultPreset: 'eac3_640k',
      note: 'E-AC3 (Dolby Digital Plus): встроенный энкодер FFmpeg поддерживает до 5.1 (6 каналов). Отличный выбор для современных ТВ и Web-DL.',
      options: [
        { id: 'eac3_3072k', bitrate: '3072k', label: '3072 kbps — Студийный Мастер (eac3_3072k)' },
        { id: 'eac3_1536k', bitrate: '1536k', label: '1536 kbps — UHD Blu-ray (eac3_1536k)' },
        { id: 'eac3_1024k', bitrate: '1024k', label: '1024 kbps — Детализированный DD+ (eac3_1024k)' },
        { id: 'eac3_768k', bitrate: '768k', label: '768 kbps — Премиум Стриминг (eac3_768k)' },
        { id: 'eac3_640k', bitrate: '640k', label: '640 kbps — High Web-DL (eac3_640k, по умолчанию)' },
        { id: 'eac3_448k', bitrate: '448k', label: '448 kbps — Стандартный Web-DL (eac3_448k)' },
        { id: 'eac3_384k', bitrate: '384k', label: '384 kbps — Экономичный 5.1 (eac3_384k)' }
      ]
    },
    ac3: {
      ext: 'ac3',
      maxChannels: 6,
      defaultPreset: 'ac3_448k',
      note: 'AC3 (Dolby Digital): максимальная совместимость со старыми ресиверами и ТВ. Максимум 5.1 (6 каналов).',
      options: [
        { id: 'ac3_640k', bitrate: '640k', label: '640 kbps — Standard Max Blu-ray (ac3_640k)' },
        { id: 'ac3_448k', bitrate: '448k', label: '448 kbps — Золотая середина (ac3_448k)' },
        { id: 'ac3_384k', bitrate: '384k', label: '384 kbps — DVD стандарт (ac3_384k)' }
      ]
    },
    aac: {
      ext: 'm4a',
      maxChannels: 8,
      defaultPreset: 'aac_384k',
      note: 'AAC (.m4a / .mp4): поддерживает Стерео, 5.1 и 7.1. Для записи экрана 2.0 достаточно 192–320k, для 5.1/7.1 — 384–512k.',
      options: [
        { id: 'aac_512k', bitrate: '512k', label: '512 kbps — Студийный AAC (aac_512k)' },
        { id: 'aac_384k', bitrate: '384k', label: '384 kbps — Стандарт YouTube 5.1 (aac_384k)' },
        { id: 'aac_320k', bitrate: '320k', label: '320 kbps — Отличное сжатие (aac_320k)' },
        { id: 'aac_256k', bitrate: '256k', label: '256 kbps — Высокое стерео' },
        { id: 'aac_192k', bitrate: '192k', label: '192 kbps — Стандарт стерео / запись экрана' }
      ]
    },
    dca: {
      ext: 'dts',
      maxChannels: 8,
      defaultPreset: 'dts_1536k',
      experimental: true,
      note: 'DTS (кодек dca): в FFmpeg считается экспериментальным, поэтому автоматически добавляется флаг -strict -2. Лучше упаковывать в .dts, .mkv или .ts.',
      options: [
        { id: 'dts_1536k', bitrate: '1536k', label: '1536 kbps — Full-rate DTS (dts_1536k)' },
        { id: 'dts_768k', bitrate: '768k', label: '768 kbps — Half-rate DTS (dts_768k)' }
      ]
    },
    libopus: {
      ext: 'opus',
      maxChannels: 8,
      defaultPreset: 'opus_256k',
      note: 'Opus: лучшее качество на низких битрейтах, поддерживает до 7.1 (для 5.1 рекомендуется 256–384k).',
      options: [
        { id: 'opus_384k', bitrate: '384k', label: '384 kbps — Прозрачный Surround 5.1/7.1' },
        { id: 'opus_256k', bitrate: '256k', label: '256 kbps — Высокое качество' },
        { id: 'opus_160k', bitrate: '160k', label: '160 kbps — Стандарт стерео' },
        { id: 'opus_96k', bitrate: '96k', label: '96 kbps — Экономичный Web' }
      ]
    },
    libmp3lame: {
      ext: 'mp3',
      maxChannels: 2,
      defaultPreset: 'mp3_320k',
      note: 'MP3: поддерживает максимум 2.0 (Стерео).',
      options: [
        { id: 'mp3_320k', bitrate: '320k', label: '320 kbps — Максимальный CBR' },
        { id: 'mp3_256k', bitrate: '256k', label: '256 kbps — Высокий' },
        { id: 'mp3_192k', bitrate: '192k', label: '192 kbps — Стандарт' }
      ]
    },
    flac: {
      ext: 'flac',
      maxChannels: 8,
      defaultPreset: 'flac_lossless',
      note: 'FLAC: сжатие без потерь (поддерживает 2.0, 5.1 и 7.1).',
      options: [
        { id: 'flac_lossless', bitrate: '', label: 'Lossless (уровень сжатия 8, без потерь)' }
      ]
    },
    pcm_s16le: {
      ext: 'wav',
      maxChannels: 8,
      defaultPreset: 'pcm_16',
      note: 'PCM WAV: полностью несжатый звук для монтажа.',
      options: [
        { id: 'pcm_16', bitrate: '', label: '16-bit PCM (без сжатия)' }
      ]
    },
    copy: {
      ext: 'mka',
      maxChannels: 8,
      defaultPreset: 'copy',
      note: 'Копирование исходного аудиопотока без перекодирования и без потерь.',
      options: [
        { id: 'copy', bitrate: '', label: 'Оригинальный битрейт (stream copy)' }
      ]
    },
    none: {
      ext: '',
      maxChannels: 0,
      defaultPreset: 'none',
      note: 'Аудиодорожка отключена (-an).',
      options: [
        { id: 'none', bitrate: '', label: 'Без звука (-an)' }
      ]
    }
  };

  // -----------------------------
  // 2. Ссылки на элементы DOM
  // -----------------------------
  const $ = (id) => document.getElementById(id);

  const state = {
    mode: 'screen',
    shell: 'cmd',
    colorPreset: 'bt709_tv'
  };

  const els = {
    // Theme
    themeBtns: document.querySelectorAll('.theme-btn'),
    systemBadge: $('systemResolvedBadge'),

    // Quick presets & Mode tabs
    quickPresets: document.querySelectorAll('.preset-chip'),
    modeTabs: document.querySelectorAll('.mode-tab'),
    shellTabs: document.querySelectorAll('.shell-tab'),

    // Blocks
    blockScreenCapture: $('blockScreenCapture'),
    blockFileInput: $('blockFileInput'),
    blockConcat: $('blockConcat'),
    blockProbe: $('blockProbe'),
    blockOutputTarget: $('blockOutputTarget'),
    probeProfile: $('probeProfile'),
    probeSaveTxt: $('probeSaveTxt'),
    sectionColor: $('sectionColor'),
    sectionVideo: $('sectionVideo'),
    sectionTime: $('sectionTime'),
    sectionAudio: $('sectionAudio'),
    sectionContainer: $('sectionContainer'),

    // Screen
    screenEngine: $('screenEngine'),
    screenTarget: $('screenTarget'),
    screenFps: $('screenFps'),
    screenRegionFields: $('screenRegionFields'),
    regionW: $('regionW'),
    regionH: $('regionH'),
    regionX: $('regionX'),
    regionY: $('regionY'),
    screenWindowField: $('screenWindowField'),
    windowTitle: $('windowTitle'),
    screenRtbuf: $('screenRtbuf'),
    screenCursor: $('screenCursor'),
    screenShowRegion: $('screenShowRegion'),
    captureAudioEnabled: $('captureAudioEnabled'),
    captureAudioDeviceWrap: $('captureAudioDeviceWrap'),
    captureAudioExtra: $('captureAudioExtra'),
    dshowDeviceSelect: $('dshowDeviceSelect'),
    dshowAudioDevice: $('dshowAudioDevice'),
    scanBrowserAudioBtn: $('scanBrowserAudioBtn'),
    toggleDshowImportBtn: $('toggleDshowImportBtn'),
    dshowImportBox: $('dshowImportBox'),
    dshowImportText: $('dshowImportText'),
    parseDshowImportBtn: $('parseDshowImportBtn'),
    dshowChannels: $('dshowChannels'),
    dshowSampleRate: $('dshowSampleRate'),
    dshowAudioBuffer: $('dshowAudioBuffer'),
    dshowBufferWrap: $('dshowBufferWrap'),
    dshowSecondWrap: $('dshowSecondWrap'),
    dshowMicSelect: $('dshowMicSelect'),
    dshowSecondAudio: $('dshowSecondAudio'),

    // File / Concat / Output
    fileDropZone: $('fileDropZone'),
    filePickerInput: $('filePickerInput'),
    filePickerBtn: $('filePickerBtn'),
    fileMetaBar: $('fileMetaBar'),
    inputFile: $('inputFile'),
    inputFolderPath: $('inputFolderPath'),
    extraAudioInput: $('extraAudioInput'),
    batchMode: $('batchMode'),
    batchExtWrap: $('batchExtWrap'),
    batchExt: $('batchExt'),
    concatMethod: $('concatMethod'),
    concatListFileWrap: $('concatListFileWrap'),
    concatListFile: $('concatListFile'),
    concatFiles: $('concatFiles'),
    outputContainer: $('outputContainer'),
    outputFile: $('outputFile'),
    overwritePolicy: $('overwritePolicy'),

    // Color
    colorCards: document.querySelectorAll('.color-card'),
    colorRadios: document.querySelectorAll('input[name="colorPreset"]'),
    pixFmt: $('pixFmt'),
    colorRange: $('colorRange'),
    colorMatrix: $('colorMatrix'),
    colorTrc: $('colorTrc'),
    swsFlags: $('swsFlags'),
    tonemapField: $('tonemapField'),
    tonemapAlgo: $('tonemapAlgo'),
    eqBrightness: $('eqBrightness'),
    eqContrast: $('eqContrast'),
    eqGamma: $('eqGamma'),
    eqSaturation: $('eqSaturation'),
    eqBrightnessVal: $('eqBrightnessVal'),
    eqContrastVal: $('eqContrastVal'),
    eqGammaVal: $('eqGammaVal'),
    eqSaturationVal: $('eqSaturationVal'),
    resetEqBtn: $('resetEqBtn'),

    // Video
    videoCodec: $('videoCodec'),
    rateControlWrap: $('rateControlWrap'),
    rateMode: $('rateMode'),
    presetWrap: $('presetWrap'),
    encoderPreset: $('encoderPreset'),
    crfBlock: $('crfBlock'),
    crfSlider: $('crfSlider'),
    crfValueLabel: $('crfValueLabel'),
    videoTune: $('videoTune'),
    bitrateBlock: $('bitrateBlock'),
    videoBitrate: $('videoBitrate'),
    videoMaxrate: $('videoMaxrate'),
    videoBufsize: $('videoBufsize'),
    geometryGrid: $('geometryGrid'),
    videoScale: $('videoScale'),
    customScaleWrap: $('customScaleWrap'),
    customScale: $('customScale'),
    outputFps: $('outputFps'),
    videoRotate: $('videoRotate'),
    videoProfile: $('videoProfile'),
    cropFilter: $('cropFilter'),
    videoSpeed: $('videoSpeed'),
    watermarkFile: $('watermarkFile'),
    filterDeinterlace: $('filterDeinterlace'),
    filterDenoise: $('filterDenoise'),

    // Time
    localPreviewWrap: $('localPreviewWrap'),
    localVideoPreview: $('localVideoPreview'),
    markStartFromVideoBtn: $('markStartFromVideoBtn'),
    markEndFromVideoBtn: $('markEndFromVideoBtn'),
    timeScaleMax: $('timeScaleMax'),
    rangeStartSlider: $('rangeStartSlider'),
    rangeEndSlider: $('rangeEndSlider'),
    rangeFillBar: $('rangeFillBar'),
    rangeStartReadout: $('rangeStartReadout'),
    rangeEndReadout: $('rangeEndReadout'),
    timeStart: $('timeStart'),
    timeEnd: $('timeEnd'),
    timeDuration: $('timeDuration'),
    seekPrecision: $('seekPrecision'),

    // Audio
    audioCodec: $('audioCodec'),
    audioPresetWrap: $('audioPresetWrap'),
    audioPresetSelect: $('audioPresetSelect'),
    audioChannelsWrap: $('audioChannelsWrap'),
    audioChannels: $('audioChannels'),
    audioNotice: $('audioNotice'),
    audioExtraGrid: $('audioExtraGrid'),
    audioCustomBitrate: $('audioCustomBitrate'),
    audioSampleRate: $('audioSampleRate'),
    audioSyncOffset: $('audioSyncOffset'),
    audioVolume: $('audioVolume'),
    audioFilterChecks: $('audioFilterChecks'),
    audioLoudnorm: $('audioLoudnorm'),
    audioDenoise: $('audioDenoise'),
    audioUpmix51: $('audioUpmix51'),

    // Container / Extra
    flagFaststart: $('flagFaststart'),
    flagMapAll: $('flagMapAll'),
    flagStripMeta: $('flagStripMeta'),
    flagStripSubs: $('flagStripSubs'),
    customExtraFlags: $('customExtraFlags'),
    logLevel: $('logLevel'),

    // Output pane
    commandOutput: $('commandOutput'),
    copyCmdBtn: $('copyCmdBtn'),
    downloadBatBtn: $('downloadBatBtn'),
    saveUserPresetBtn: $('saveUserPresetBtn'),
    resetAllBtn: $('resetAllBtn'),
    userPresetsWrap: $('userPresetsWrap'),
    userPresetsList: $('userPresetsList'),
    exportPresetsBtn: $('exportPresetsBtn'),
    importPresetsBtn: $('importPresetsBtn'),
    importPresetFile: $('importPresetFile'),
    validationBox: $('validationBox'),
    explainList: $('explainList'),
    tokenCountBadge: $('tokenCountBadge'),
    diagCopyBtns: document.querySelectorAll('.diag-copy'),
    toast: $('toast')
  };

  // -----------------------------
  // 3. Система тем (Dark / Light / System)
  // -----------------------------
  const mediaDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(mode) {
    const resolved = mode === 'system'
      ? (mediaDark && mediaDark.matches ? 'dark' : 'light')
      : mode;

    const root = document.documentElement;
    root.setAttribute('data-theme', mode);
    root.setAttribute('data-resolved-theme', resolved);
    root.style.colorScheme = resolved;

    try {
      localStorage.setItem('ffmpeg_studio_theme', mode);
    } catch (e) {}

    els.themeBtns.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.themeValue === mode ? 'true' : 'false');
    });

    if (els.systemBadge) {
      els.systemBadge.textContent = mode === 'system' ? `(${resolved === 'dark' ? 'Dark' : 'Light'})` : '';
    }
  }

  if (mediaDark) {
    const onSysChange = () => {
      if (document.documentElement.getAttribute('data-theme') === 'system') {
        applyTheme('system');
      }
    };
    if (mediaDark.addEventListener) mediaDark.addEventListener('change', onSysChange);
    else if (mediaDark.addListener) mediaDark.addListener(onSysChange);
  }

  els.themeBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeValue));
  });

  applyTheme(document.documentElement.getAttribute('data-theme') || 'dark');

  // -----------------------------
  // 4. Утилиты
  // -----------------------------
  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove('is-visible');
    }, 2400);
  }

  function copyText(text, successMsg = 'Скопировано в буфер обмена') {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch (e) {
      showToast('Не удалось скопировать автоматически');
    }
    document.body.removeChild(ta);
  }

  function quoteArg(str, shell = state.shell) {
    const val = String(str);
    if (!val) return '""';
    if (/^[a-zA-Z0-9_.\-/:=+@]+$/.test(val)) return val;
    if (shell === 'bash') {
      return `"${val.replace(/(["\\$`])/g, '\\$1')}"`;
    }
    return `"${val.replace(/"/g, '\\"')}"`;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function updateFileExtension(newExt) {
    const cur = els.outputFile.value.trim() || 'output';
    if (!newExt) return;
    if (/\.[a-zA-Z0-9]{2,5}$/.test(cur)) {
      els.outputFile.value = cur.replace(/\.[a-zA-Z0-9]{2,5}$/, '.' + newExt);
    } else {
      els.outputFile.value = cur + '.' + newExt;
    }
  }

  // -----------------------------
  // 5. Управление пресетами аудио (E-AC3, AC3, AAC, DTS и др.)
  // -----------------------------
  function populateAudioPresets(keepSelection = false) {
    const codec = els.audioCodec.value;
    const info = AUDIO_CODEC_PRESETS[codec];
    const prevVal = els.audioPresetSelect.value;

    els.audioPresetSelect.innerHTML = '';
    info.options.forEach((opt) => {
      const o = document.createElement('option');
      o.value = opt.id;
      o.textContent = opt.label;
      o.dataset.bitrate = opt.bitrate;
      els.audioPresetSelect.appendChild(o);
    });

    if (keepSelection && info.options.some((o) => o.id === prevVal)) {
      els.audioPresetSelect.value = prevVal;
    } else {
      els.audioPresetSelect.value = info.defaultPreset;
    }

    const isNone = codec === 'none';
    const isCopy = codec === 'copy';
    const isLosslessNoBitrate = codec === 'flac' || codec === 'pcm_s16le';

    els.audioPresetWrap.classList.toggle('is-hidden', isNone || isCopy || isLosslessNoBitrate);
    els.audioChannelsWrap.classList.toggle('is-hidden', isNone || isCopy);
    els.audioExtraGrid.classList.toggle('is-hidden', isNone || isCopy);
    els.audioFilterChecks.classList.toggle('is-hidden', isNone || isCopy);

    if (state.mode === 'audio' && info.ext) {
      els.outputContainer.value = info.ext;
      updateFileExtension(info.ext);
    }
  }

  // -----------------------------
  // 6. Синхронизация видимости интерфейса
  // -----------------------------
  function syncUI() {
    const mode = state.mode;
    const isScreen = mode === 'screen';
    const isAudioOnly = mode === 'audio';
    const isConcat = mode === 'concat';
    const isGif = mode === 'gif';
    const isProbe = mode === 'probe';

    els.blockScreenCapture.classList.toggle('is-hidden', !isScreen);
    els.blockFileInput.classList.toggle('is-hidden', isScreen || isConcat);
    els.blockConcat.classList.toggle('is-hidden', !isConcat);
    els.blockProbe.classList.toggle('is-hidden', !isProbe);
    els.blockOutputTarget.classList.toggle('is-hidden', isProbe);

    els.batchExtWrap.classList.toggle('is-hidden', !els.batchMode.checked);
    els.concatListFileWrap.classList.toggle('is-hidden', els.concatMethod.value !== 'demuxer');

    // Screen sub-fields
    const st = els.screenTarget.value;
    els.screenRegionFields.classList.toggle('is-hidden', st !== 'region');
    els.screenWindowField.classList.toggle('is-hidden', st !== 'window');
    const audioMode = els.captureAudioEnabled.value;
    const isDshow = audioMode === 'dshow';
    const isAudioOn = audioMode !== 'none';
    els.captureAudioDeviceWrap.classList.toggle('is-hidden', !isDshow);
    els.captureAudioExtra.classList.toggle('is-hidden', !isAudioOn);
    els.dshowBufferWrap.classList.toggle('is-hidden', !isDshow);
    els.dshowSecondWrap.classList.toggle('is-hidden', !isDshow);
    if (!isDshow) els.dshowImportBox.classList.add('is-hidden');
    els.dshowSecondAudio.classList.toggle('is-hidden', els.dshowMicSelect.value !== '__custom__');

    // Color & Video sections visibility
    els.sectionColor.classList.toggle('is-hidden', isAudioOnly || isGif || isProbe);
    els.sectionVideo.classList.toggle('is-hidden', isAudioOnly || isProbe);
    els.sectionTime.classList.toggle('is-hidden', isProbe);
    els.sectionAudio.classList.toggle('is-hidden', isGif || isProbe);
    els.sectionContainer.classList.toggle('is-hidden', isProbe);

    // Color cards highlight
    els.colorCards.forEach((card) => {
      const radio = card.querySelector('input[type="radio"]');
      card.classList.toggle('is-selected', radio.checked);
    });
    els.tonemapField.classList.toggle('is-hidden', state.colorPreset !== 'hdr_sdr');

    // Video codec dependent controls
    const vc = els.videoCodec.value;
    const isVCopyOrNone = vc === 'copy' || vc === 'none' || isGif;
    els.rateControlWrap.classList.toggle('is-hidden', isVCopyOrNone);
    els.presetWrap.classList.toggle('is-hidden', isVCopyOrNone || vc === 'mpeg4' || vc === 'libvpx-vp9');
    els.crfBlock.classList.toggle('is-hidden', isVCopyOrNone || els.rateMode.value !== 'crf');
    els.bitrateBlock.classList.toggle('is-hidden', isVCopyOrNone || els.rateMode.value === 'crf');
    els.geometryGrid.classList.toggle('is-hidden', vc === 'copy' || vc === 'none');
    els.customScaleWrap.classList.toggle('is-hidden', els.videoScale.value !== 'custom');

    // CRF label
    const crf = Number(els.crfSlider.value);
    let crfHint = 'баланс';
    if (crf === 0) crfHint = 'абсолютный Lossless';
    else if (crf <= 16) crfHint = 'архив / эталон';
    else if (crf <= 20) crfHint = 'визуально без потерь';
    else if (crf <= 24) crfHint = 'отличное качество';
    else if (crf <= 29) crfHint = 'компактный Web';
    else crfHint = 'сильное сжатие';
    els.crfValueLabel.textContent = `${crf} (${crfHint})`;

    // EQ sliders labels
    els.eqBrightnessVal.textContent = Number(els.eqBrightness.value).toFixed(2);
    els.eqContrastVal.textContent = Number(els.eqContrast.value).toFixed(2);
    els.eqGammaVal.textContent = Number(els.eqGamma.value).toFixed(2);
    els.eqSaturationVal.textContent = Number(els.eqSaturation.value).toFixed(2);

    // Audio compatibility notice
    updateAudioNotice();
  }

  function updateAudioNotice() {
    const codec = els.audioCodec.value;
    const info = AUDIO_CODEC_PRESETS[codec];
    const ch = Number(els.audioChannels.value) || 0;
    const messages = [];
    let isWarn = false;

    if (info && info.note && codec !== 'none' && codec !== 'copy') {
      messages.push(info.note);
    }

    if (ch > info.maxChannels && info.maxChannels > 0) {
      isWarn = true;
      messages.unshift(
        `Внимание: выбранный кодек ${codec.toUpperCase()} в FFmpeg поддерживает максимум ${info.maxChannels} каналов (${info.maxChannels === 6 ? '5.1' : '2.0'}), а у вас выбрано ${ch === 8 ? '7.1 (8 каналов)' : ch + ' каналов'}. Для 7.1 используйте AAC, DTS (dca), Opus, FLAC или PCM.`
      );
    }

    if (codec === 'dca' && ['mp4', 'mov'].includes(els.outputContainer.value)) {
      isWarn = true;
      messages.push('Совет: контейнер MP4 плохо дружит с DTS — лучше выбрать .mkv, .ts или .dts.');
    }

    if (state.mode === 'screen' && els.captureAudioEnabled.value === 'dshow' && (ch === 6 || ch === 8) && Number(els.dshowChannels.value) !== ch) {
      isWarn = true;
      messages.push(`Чтобы записать реальный ${ch === 6 ? '5.1' : '7.1'} с экрана, переключите устройство Windows в режим ${ch === 6 ? '5.1' : '7.1'} и выберите столько же каналов в пункте «Каналов на входе» (вверху).`);
    }

    if (messages.length) {
      els.audioNotice.classList.remove('is-hidden', 'audio-notice--warn', 'audio-notice--info');
      els.audioNotice.classList.add(isWarn ? 'audio-notice--warn' : 'audio-notice--info');
      els.audioNotice.textContent = messages.join(' ');
    } else {
      els.audioNotice.classList.add('is-hidden');
    }
  }

  // -----------------------------
  // 7. Генерация команды FFmpeg и объяснений
  // -----------------------------
  function buildCommand() {
    const mode = state.mode;
    const shell = state.shell;
    const isBash = shell === 'bash';
    const isBat = shell === 'bat';

    const args = [];
    const explains = [];
    const validations = [];

    const addExp = (flag, text) => explains.push({ flag, text });
    const addVal = (type, text) => validations.push({ type, text });

    // Отдельная ветка для режима анализа файла (ffprobe)
    if (mode === 'probe') {
      const rawIn = els.inputFile.value.trim() || 'c1apture.mp4';
      const folder = els.inputFolderPath.value.trim().replace(/[\\/]+$/, '');
      const sep = isBash ? '/' : '\\';
      const resolvedIn = (folder && !/[\\/]/.test(rawIn)) ? `${folder}${sep}${rawIn}` : rawIn;
      const inQuoted = quoteArg(resolvedIn, shell);
      const prof = els.probeProfile.value;
      const pArgs = ['-hide_banner', '-v', 'error'];

      if (prof === 'full') {
        pArgs.push('-show_format', '-show_streams', '-of', 'default=noprint_wrappers=1');
        addExp('-show_format -show_streams', 'Выводит все параметры контейнера, видеокодека, цветопередачи, аудио и теги энкодера');
      } else if (prof === 'color_codec') {
        pArgs.push('-show_entries', 'stream=index,codec_type,codec_name,profile,width,height,pix_fmt,r_frame_rate,color_range,color_space,color_transfer,color_primaries,channels,channel_layout,sample_rate,bit_rate', '-of', 'default=noprint_wrappers=1');
        addExp('-show_entries stream=…', 'Краткий отчёт только по кодекам, FPS, каналам и цветовым тегам');
      } else if (prof === 'json') {
        pArgs.push('-show_format', '-show_streams', '-of', 'json');
        addExp('-of json', 'Машиночитаемый формат JSON');
      } else if (prof === 'frames_info') {
        pArgs.push('-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=nb_read_frames,avg_frame_rate,r_frame_rate,bit_rate', '-of', 'default=noprint_wrappers=1');
        addExp('-count_frames', 'Точный подсчёт реального количества кадров в файле');
      }

      pArgs.push(inQuoted);
      let probeCmd = `ffprobe ${pArgs.join(' ')}`;
      const txtOut = els.probeSaveTxt.value.trim();
      if (txtOut) {
        probeCmd += ` > ${quoteArg(txtOut, shell)}`;
        addExp(`> ${txtOut}`, 'Сохранение результата сканирования в текстовый файл');
      }
      if (isBat) {
        probeCmd = `@echo off\r\nchcp 65001 >nul\r\n${probeCmd}\r\npause`;
      }
      addVal('ok', 'Выполните эту команду в папке с файлом — вы увидите точный кодек, профиль, FPS и цветовое пространство.');
      renderOutput(probeCmd, explains, validations, pArgs.length);
      return probeCmd;
    }

    const vc = mode === 'audio' ? 'none' : (mode === 'gif' ? 'gif' : els.videoCodec.value);
    const ac = mode === 'gif' ? 'none' : els.audioCodec.value;
    const container = els.outputContainer.value;

    // 7.1 Overwrite & Log level
    if (els.overwritePolicy.value !== 'ask') {
      args.push(els.overwritePolicy.value);
      addExp(els.overwritePolicy.value, els.overwritePolicy.value === '-y' ? 'Перезаписать выходной файл без запроса' : 'Запретить перезапись существующего файла');
    }
    if (els.logLevel.value !== 'default') {
      args.push('-loglevel', els.logLevel.value);
      addExp(`-loglevel ${els.logLevel.value}`, 'Уровень подробности логов в консоли');
    }

    // 7.2 Audio Sync offset (input option before audio -i)
    const syncOffset = parseFloat(els.audioSyncOffset.value) || 0;

    // 7.3 Fast seek (-ss before -i)
    const tStart = els.timeStart.value.trim();
    const tEnd = els.timeEnd.value.trim();
    const tDur = els.timeDuration.value.trim();
    const seekFast = els.seekPrecision.value === 'fast';

    if (tStart && seekFast && mode !== 'screen') {
      args.push('-ss', tStart);
      addExp(`-ss ${tStart}`, 'Быстрый переход к началу фрагмента по ключевым кадрам (до -i)');
    }

    // 7.4 Inputs
    let hasAudioInput = false;
    let audioInputIndex = 0;

    if (mode === 'screen') {
      const eng = els.screenEngine.value;
      const fps = Math.max(1, Number(els.screenFps.value) || 30);

      if (eng === 'gdigrab') {
        args.push('-f', 'gdigrab', '-framerate', String(fps));
        args.push('-rtbufsize', els.screenRtbuf.value);
        args.push('-draw_mouse', els.screenCursor.value);
        if (els.screenShowRegion.value === '1') args.push('-show_region', '1');

        if (els.screenTarget.value === 'region') {
          const w = els.regionW.value || '1920';
          const h = els.regionH.value || '1080';
          const x = els.regionX.value || '0';
          const y = els.regionY.value || '0';
          args.push('-offset_x', x, '-offset_y', y, '-video_size', `${w}x${h}`);
          args.push('-i', 'desktop');
          addExp('-f gdigrab -i desktop', `Захват области ${w}x${h} (смещение ${x},${y}) при ${fps} FPS`);
        } else if (els.screenTarget.value === 'window') {
          const win = els.windowTitle.value.trim() || 'Window Title';
          args.push('-i', quoteArg(`title=${win}`, shell));
          addExp(`-f gdigrab -i title=…`, `Захват конкретного окна «${win}» при ${fps} FPS`);
        } else {
          args.push('-i', 'desktop');
          addExp('-f gdigrab -i desktop', `Захват всего рабочего стола Windows при ${fps} FPS (буфер ${els.screenRtbuf.value})`);
        }
      } else if (eng === 'ddagrab') {
        const filtArgs = [`framerate=${fps}`, `draw_mouse=${els.screenCursor.value}`];
        if (els.screenTarget.value === 'region') {
          filtArgs.push(`offset_x=${els.regionX.value || 0}`, `offset_y=${els.regionY.value || 0}`, `video_size=${els.regionW.value || 1920}x${els.regionH.value || 1080}`);
        } else if (els.screenTarget.value === 'window') {
          addVal('warn', 'Движок ddagrab захватывает только весь экран или область (region). Для захвата отдельного окна выберите движок «gdigrab».');
        }
        args.push('-f', 'lavfi', '-rtbufsize', els.screenRtbuf.value, '-i', quoteArg(`ddagrab=${filtArgs.join(':')},hwdownload,format=bgra`, shell));
        addExp('-f lavfi -i ddagrab=…', `Аппаратный GPU-захват Desktop Duplication (${fps} FPS, низкая нагрузка на CPU)`);
        addVal('ok', 'ddagrab работает в FFmpeg 6–8 на Windows 10/11 и держит стабильные 30–60 FPS.');
      } else if (eng === 'x11grab') {
        args.push('-f', 'x11grab', '-framerate', String(fps));
        if (els.screenTarget.value === 'region') {
          args.push('-video_size', `${els.regionW.value || 1920}x${els.regionH.value || 1080}`);
          args.push('-i', `:0.0+${els.regionX.value || 0},${els.regionY.value || 0}`);
        } else {
          args.push('-i', ':0.0');
        }
        addExp('-f x11grab', `Захват экрана Linux X11 (${fps} FPS)`);
      } else if (eng === 'avfoundation') {
        args.push('-f', 'avfoundation', '-framerate', String(fps), '-capture_cursor', els.screenCursor.value, '-i', '"1:none"');
        addExp('-f avfoundation', `Захват экрана macOS (${fps} FPS)`);
      }

      // Захват аудио при записи экрана (DirectShow или OpenAL по умолчанию)
      const capAudioMode = els.captureAudioEnabled.value;
      const dshowChRaw = els.dshowChannels.value;
      const isDownmixStereo = dshowChRaw === '6_to_2' || dshowChRaw === '8_to_2';
      const inputChCount = dshowChRaw === '6_to_2' ? '6' : (dshowChRaw === '8_to_2' ? '8' : dshowChRaw);

      if (capAudioMode === 'dshow' && ac !== 'none') {
        hasAudioInput = true;
        audioInputIndex = 1;

        if (syncOffset !== 0) {
          args.push('-itsoffset', String(syncOffset));
          addExp(`-itsoffset ${syncOffset}`, 'Коррекция задержки звука относительно видео (сек)');
        }

        args.push('-f', 'dshow', '-rtbufsize', els.screenRtbuf.value);
        if (els.dshowAudioBuffer.value !== 'auto') {
          args.push('-audio_buffer_size', els.dshowAudioBuffer.value);
        }
        if (inputChCount !== 'auto') {
          args.push('-channels', inputChCount);
        }
        if (els.dshowSampleRate.value !== 'auto') {
          args.push('-sample_rate', els.dshowSampleRate.value);
        }
        const rawDev = els.dshowAudioDevice.value.trim();
        if (!rawDev) {
          addVal('warn', 'Аудиоустройство не выбрано: укажите его в списке, нажмите «Найти устройства» / «Импорт из FFmpeg» или выберите режим «Устройство записи Windows по умолчанию (OpenAL)».');
        }
        const devName = rawDev || 'Стерео микшер (Realtek(R) Audio)';
        args.push('-i', quoteArg(`audio=${devName}`, shell));
        addExp(`-f dshow -i audio=…`, `Захват звука с «${devName}» (${inputChCount === 'auto' ? 'каналы авто' : inputChCount + ' ch'})`);

        const micVal = els.dshowMicSelect.value === '__custom__'
          ? els.dshowSecondAudio.value.trim()
          : els.dshowMicSelect.value.trim();
        if (micVal) {
          args.push('-f', 'dshow', '-i', quoteArg(`audio=${micVal}`, shell));
          addExp('Второй dshow вход', `Микрофон «${micVal}» (микшируется с системным звуком через amix)`);
        }
      } else if (capAudioMode === 'openal' && ac !== 'none') {
        hasAudioInput = true;
        audioInputIndex = 1;
        if (syncOffset !== 0) args.push('-itsoffset', String(syncOffset));

        args.push('-f', 'openal');
        if (inputChCount === '1' || inputChCount === '2') {
          args.push('-channels', inputChCount);
        }
        if (els.dshowSampleRate.value !== 'auto') {
          args.push('-sample_rate', els.dshowSampleRate.value);
        }
        args.push('-i', '""');
        addExp('-f openal -i ""', 'Захват с устройства записи Windows, выбранного по умолчанию');
      }
    } else if (mode === 'concat') {
      if (els.concatMethod.value === 'demuxer') {
        const listName = els.concatListFile.value.trim() || 'list.txt';
        args.push('-f', 'concat', '-safe', '0', '-i', quoteArg(listName, shell));
        addExp(`-f concat -safe 0 -i ${listName}`, 'Склейка файлов из текстового списка (формат строк: file \'part1.mp4\')');
      } else {
        const files = els.concatFiles.value.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
        const list = files.length ? files : ['part1.mp4', 'part2.mp4'];
        list.forEach((f) => args.push('-i', quoteArg(f, shell)));
        const n = list.length;
        const pairs = Array.from({ length: n }, (_, i) => `[${i}:v][${i}:a]`).join('');
        args.push('-filter_complex', quoteArg(`${pairs}concat=n=${n}:v=1:a=1[v][a]`, shell));
        args.push('-map', '[v]', '-map', '[a]');
        addExp(`concat=n=${n}`, `Перекодирующая склейка ${n} разных файлов в единый поток`);
      }
    } else {
      // File input (convert / cut / audio / gif)
      const rawIn = els.inputFile.value.trim() || 'input.mp4';
      const folder = els.inputFolderPath.value.trim().replace(/[\\/]+$/, '');
      const sep = isBash ? '/' : '\\';
      const hasAbsOrDir = /[\\/]/.test(rawIn);
      const resolvedIn = (!els.batchMode.checked && folder && !hasAbsOrDir)
        ? `${folder}${sep}${rawIn}`
        : rawIn;

      const inToken = els.batchMode.checked
        ? (isBash ? '"$f"' : (isBat ? '"%%f"' : '"%f"'))
        : quoteArg(resolvedIn, shell);

      args.push('-i', inToken);
      addExp(`-i ${inToken}`, 'Входной медиафайл');

      const extraAud = els.extraAudioInput.value.trim();
      if (extraAud) {
        hasAudioInput = true;
        audioInputIndex = 1;
        if (syncOffset !== 0) {
          args.push('-itsoffset', String(syncOffset));
        }
        args.push('-i', quoteArg(extraAud, shell));
        addExp(`-i ${extraAud}`, 'Внешняя аудиодорожка');
      }
    }

    // Watermark input
    const wm = els.watermarkFile.value.trim();
    const useWatermark = Boolean(wm) && mode !== 'audio' && mode !== 'gif' && mode !== 'concat' && vc !== 'copy' && vc !== 'none';
    if (useWatermark) {
      args.push('-i', quoteArg(wm, shell));
      addExp(`-i ${wm}`, 'Изображение логотипа / водяного знака');
    }

    // Accurate seek (-ss after -i)
    if (tStart && !seekFast && mode !== 'screen') {
      args.push('-ss', tStart);
      addExp(`-ss ${tStart}`, 'Точный покадровый переход к началу фрагмента (после -i)');
    }
    if (tEnd) {
      args.push('-to', tEnd);
      addExp(`-to ${tEnd}`, 'Конечный таймкод остановки');
    } else if (tDur) {
      args.push('-t', tDur);
      addExp(`-t ${tDur}`, 'Ограничение длительности записи / вырезки');
    }

    // 7.5 Video Filters & Color Pipeline
    const vFilters = [];
    const colorPreset = state.colorPreset;
    const isCopyVideo = vc === 'copy' || vc === 'none';

    let targetPixFmt = els.pixFmt.value;
    let targetRange = els.colorRange.value;
    let targetMatrix = els.colorMatrix.value;
    let targetTrc = els.colorTrc.value;
    let targetPrimaries = targetMatrix === 'smpte170m' ? 'smpte170m' : (targetMatrix === 'bt2020nc' ? 'bt2020' : targetMatrix);

    if (!isCopyVideo && mode !== 'gif' && mode !== 'audio') {
      if (colorPreset === 'bt709_tv') {
        if (targetPixFmt === 'auto') targetPixFmt = 'yuv420p';
        if (targetRange === 'auto') targetRange = 'tv';
        if (targetMatrix === 'auto') targetMatrix = 'bt709';
        if (targetPrimaries === 'auto') targetPrimaries = 'bt709';
        if (targetTrc === 'auto') targetTrc = 'bt709';
      } else if (colorPreset === 'bt709_444') {
        if (targetPixFmt === 'auto') targetPixFmt = 'yuv444p';
        if (targetRange === 'auto') targetRange = 'tv';
        if (targetMatrix === 'auto') targetMatrix = 'bt709';
        if (targetPrimaries === 'auto') targetPrimaries = 'bt709';
        if (targetTrc === 'auto') targetTrc = 'bt709';
      } else if (colorPreset === 'bt709_pc') {
        if (targetPixFmt === 'auto') targetPixFmt = 'yuv420p';
        if (targetRange === 'auto') targetRange = 'pc';
        if (targetMatrix === 'auto') targetMatrix = 'bt709';
        if (targetPrimaries === 'auto') targetPrimaries = 'bt709';
        if (targetTrc === 'auto') targetTrc = 'bt709';
      } else if (colorPreset === 'rgb_lossless') {
        if (targetPixFmt === 'auto') targetPixFmt = 'rgb24';
        if (targetRange === 'auto') targetRange = 'pc';
      }

      // Geometry filters first
      if (els.filterDeinterlace.checked) {
        vFilters.push('yadif');
        addExp('yadif', 'Деинтерлейсинг (удаление чересстрочных полос)');
      }
      if (els.cropFilter.value.trim()) {
        vFilters.push(`crop=${els.cropFilter.value.trim()}`);
        addExp('crop', 'Обрезка области кадра');
      }
      if (els.videoRotate.value !== 'none') {
        vFilters.push(els.videoRotate.value);
        addExp(els.videoRotate.value, 'Поворот / зеркальное отражение видео');
      }
      if (els.filterDenoise.checked) {
        vFilters.push('hqdn3d');
        addExp('hqdn3d', 'Шумоподавление видеопотока');
      }

      // Scale & Color conversion
      const scaleTarget = els.videoScale.value === 'custom'
        ? (els.customScale.value.trim() || '1920:-2')
        : els.videoScale.value;
      const hasScale = scaleTarget !== 'source';
      const sws = els.swsFlags.value;

      if (colorPreset === 'hdr_sdr') {
        const tm = els.tonemapAlgo.value;
        vFilters.push(`zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=${tm}:desat=0,zscale=t=bt709:m=bt709:r=tv,format=${targetPixFmt === 'auto' ? 'yuv420p' : targetPixFmt}`);
        if (hasScale) vFilters.push(`scale=${scaleTarget}:flags=${sws}`);
        addExp(`zscale + tonemap=${tm}`, 'Преобразование HDR в SDR с сохранением контраста и без блёклости');
        targetMatrix = 'bt709';
        targetPrimaries = 'bt709';
        targetTrc = 'bt709';
        targetRange = 'tv';
      } else if (colorPreset !== 'source') {
        if (colorPreset === 'rgb_lossless') {
          if (hasScale) vFilters.push(`scale=${scaleTarget}:flags=${sws}`);
        } else {
          const scaleDims = hasScale ? `${scaleTarget}:` : '';
          const inRangePart = mode === 'screen' ? 'in_range=full:' : '';
          const matPart = targetMatrix !== 'auto' ? `out_color_matrix=${targetMatrix}:` : '';
          const rngPart = targetRange !== 'auto' ? `out_range=${targetRange}:` : '';
          vFilters.push(`scale=${scaleDims}${inRangePart}${matPart}${rngPart}flags=${sws}`);
          if (targetPixFmt !== 'auto') {
            vFilters.push(`format=${targetPixFmt}`);
          }
          addExp(`scale=…out_color_matrix=${targetMatrix}:out_range=${targetRange}`, 'Точный пересчёт RGB→YUV без потемнения и потери контраста');
        }
      } else if (hasScale) {
        vFilters.push(`scale=${scaleTarget}:flags=${sws}`);
      }

      // EQ adjustment
      const b = parseFloat(els.eqBrightness.value);
      const c = parseFloat(els.eqContrast.value);
      const g = parseFloat(els.eqGamma.value);
      const s = parseFloat(els.eqSaturation.value);
      if (b !== 0 || c !== 1 || g !== 1 || s !== 1) {
        vFilters.push(`eq=brightness=${b}:contrast=${c}:gamma=${g}:saturation=${s}`);
        addExp('eq=…', `Ручная коррекция экспозиции (яркость ${b}, контраст ${c}, гамма ${g}, насыщенность ${s})`);
      }

      // Speed
      const spd = parseFloat(els.videoSpeed.value);
      if (spd !== 1) {
        const pts = (1 / spd).toFixed(4).replace(/\.?0+$/, '');
        vFilters.push(`setpts=${pts}*PTS`);
        addExp(`setpts=${pts}*PTS`, `Изменение скорости видео в ${spd}x`);
      }

      // Validation messages for color
      if (colorPreset === 'bt709_tv') {
        addVal('ok', 'Цветопередача защищена: явный пересчёт в BT.709 + точные теги метаданных предотвратят потемнение в VLC и браузерах.');
      } else if (colorPreset === 'bt709_444') {
        addVal('ok', 'Режим YUV 4:4:4 сохраняет идеальную резкость цветного текста интерфейса (не сжимает цветность 4:2:0).');
      } else if (colorPreset === 'rgb_lossless' && vc !== 'libx264rgb') {
        addVal('warn', 'Для чистого RGB без потерь рекомендуется выбрать видеокодек «libx264rgb» (выбрав пресет цвета выше, он подставится автоматически).');
      } else if (colorPreset === 'bt709_pc') {
        addVal('warn', 'Режим Full/PC (0–255) идеален для монтажа и современных плееров, но некоторые старые ТВ/браузеры могут обрезать тени. Для 100% совместимости лучше «Эталон BT.709 (TV)».');
      }
    }

    // 7.6 GIF Mode special filter
    if (mode === 'gif') {
      const gifFps = els.outputFps.value !== 'source' ? els.outputFps.value : '15';
      const gifScale = els.videoScale.value === 'custom'
        ? (els.customScale.value.trim() || '720:-1')
        : (els.videoScale.value === 'source' ? '720:-1' : els.videoScale.value.replace(':-2', ':-1'));
      args.push('-vf', quoteArg(`fps=${gifFps},scale=${gifScale}:flags=lanczos,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=5`, shell));
      addExp('palettegen + paletteuse', `Генерация оптимальной 256-цветной палитры для чёткого GIF (${gifFps} FPS)`);
    } else if (mode !== 'audio' && mode !== 'concat') {
      if (useWatermark) {
        const wmInputIdx = hasAudioInput ? 2 : 1;
        const baseChain = vFilters.length ? `[0:v]${vFilters.join(',')}[v0];[v0][${wmInputIdx}:v]overlay=W-w-20:H-h-20[vout]` : `[0:v][${wmInputIdx}:v]overlay=W-w-20:H-h-20[vout]`;
        args.push('-filter_complex', quoteArg(baseChain, shell));
        args.push('-map', '[vout]');
        if (ac !== 'none') args.push('-map', hasAudioInput ? `${audioInputIndex}:a` : '0:a?');
        addExp('overlay=W-w-20:H-h-20', 'Наложение логотипа в правый нижний угол');
      } else if (vFilters.length) {
        args.push('-vf', quoteArg(vFilters.join(','), shell));
      }
    }

    // Проверка скорости записи экрана (чтобы не падало до 9 FPS)
    if (mode === 'screen' && vc === 'libx264') {
      const fpsNum = Number(els.screenFps.value) || 30;
      const slowSws = els.swsFlags.value.includes('accurate_rnd');
      const slowPreset = !['ultrafast', 'superfast'].includes(els.encoderPreset.value);
      const hasZeroLat = els.videoTune.value === 'zerolatency';
      if (hasZeroLat) {
        addVal('warn', 'Внимание: тюнинг «zerolatency» отключает многопоточную очередь кадров x264 и может снизить запись до ~9 FPS. Поставьте «Тюнинг кодировщика: Не задан».');
      } else if (slowSws || slowPreset || (els.screenEngine.value === 'gdigrab' && fpsNum > 30)) {
        addVal('warn', 'Совет по FPS: для максимальной плавности используйте «ddagrab» (GPU), скейлер «bilinear», пресет «ultrafast» или аппаратный кодек видеокарты (NVENC / QSV / AMF).');
      }
    }

    // 7.7 Map streams when screen+audio or external audio
    if (!useWatermark && mode !== 'concat' && mode !== 'gif') {
      if (mode === 'screen' && els.captureAudioEnabled.value !== 'none' && ac !== 'none') {
        const micVal = els.captureAudioEnabled.value === 'dshow'
          ? (els.dshowMicSelect.value === '__custom__' ? els.dshowSecondAudio.value.trim() : els.dshowMicSelect.value.trim())
          : '';
        if (micVal) {
          args.push('-filter_complex', quoteArg('[1:a][2:a]amix=inputs=2:duration=longest:normalize=0[aout]', shell));
          args.push('-map', '0:v', '-map', '[aout]');
        } else {
          args.push('-map', '0:v', '-map', '1:a');
        }
      } else if (els.extraAudioInput.value.trim() && mode !== 'audio') {
        args.push('-map', '0:v:0', '-map', '1:a:0');
        addExp('-map 0:v:0 -map 1:a:0', 'Берём видео из первого файла, а звук — из подключённой аудиодорожки');
      } else if (els.flagMapAll.checked) {
        args.push('-map', '0');
        addExp('-map 0', 'Копировать все видео-, аудио- и субтитровые дорожки источника');
      }
    }

    // 7.8 Video Codec & Quality flags
    if (mode === 'audio') {
      args.push('-vn');
      addExp('-vn', 'Отключить видеопоток (вывод только аудио)');
    } else if (mode !== 'gif') {
      if (vc === 'none') {
        args.push('-vn');
        addExp('-vn', 'Удалить видеодорожку');
      } else if (vc === 'copy') {
        args.push('-c:v', 'copy');
        addExp('-c:v copy', 'Мгновенное копирование видео без перекодирования и потерь');
        if (vFilters.length) {
          addVal('err', 'Фильтры видео (масштаб, цвет, поворот) не работают при режиме «copy»! Выберите кодек (например libx264) или отключите фильтры.');
        }
      } else {
        args.push('-c:v', vc);
        addExp(`-c:v ${vc}`, `Видеокодек ${vc}`);

        if (els.outputFps.value !== 'source') {
          args.push('-r', els.outputFps.value);
          addExp(`-r ${els.outputFps.value}`, `Выходная частота кадров ${els.outputFps.value} FPS`);
        }

        // Preset / Quality & Tune
        const isNvenc = vc.includes('nvenc');
        const isAmf = vc.includes('amf');
        const isQsv = vc.includes('qsv');
        if (!['mpeg4', 'libvpx-vp9'].includes(vc)) {
          let presetVal = els.encoderPreset.value;
          if (isAmf) {
            const amfMap = { ultrafast: 'speed', superfast: 'speed', veryfast: 'speed', fast: 'balanced', medium: 'balanced', slow: 'quality', veryslow: 'quality' };
            const qVal = amfMap[presetVal] || 'speed';
            args.push('-quality', qVal);
            addExp(`-quality ${qVal}`, 'Режим скорости аппаратного блока AMD VCE/AMF');
          } else {
            if (isNvenc) {
              const nvMap = { ultrafast: 'p1', superfast: 'p2', veryfast: 'p3', fast: 'p4', medium: 'p5', slow: 'p6', veryslow: 'p7' };
              presetVal = nvMap[presetVal] || 'p4';
            } else if (isQsv && (presetVal === 'ultrafast' || presetVal === 'superfast')) {
              presetVal = 'veryfast';
            }
            args.push('-preset', presetVal);
            addExp(`-preset ${presetVal}`, 'Баланс скорости кодирования и степени сжатия');
          }
        }

        if (els.videoTune.value !== 'none' && (vc === 'libx264' || vc === 'libx264rgb' || vc === 'libx265')) {
          args.push('-tune', els.videoTune.value);
          addExp(`-tune ${els.videoTune.value}`, 'Оптимизация алгоритма под тип контента');
        }

        if (els.videoProfile.value !== 'auto' && vc.includes('264')) {
          args.push('-profile:v', els.videoProfile.value);
        }

        // Rate control
        if (els.rateMode.value === 'crf') {
          const crf = els.crfSlider.value;
          if (isNvenc) {
            args.push('-rc', 'vbr', '-cq', crf, '-b:v', '0');
            addExp(`-cq ${crf}`, 'Постоянное качество для NVIDIA NVENC');
          } else if (vc === 'h264_qsv') {
            args.push('-global_quality', crf);
          } else if (vc === 'h264_amf') {
            args.push('-rc', 'cqp', '-qp_i', crf, '-qp_p', crf);
          } else if (vc === 'libvpx-vp9') {
            args.push('-crf', crf, '-b:v', '0');
            addExp(`-crf ${crf} -b:v 0`, 'Режим постоянного качества VP9');
          } else if (vc === 'mpeg4') {
            const qscale = Math.max(1, Math.min(31, Math.round(Number(crf) / 2)));
            args.push('-q:v', String(qscale));
          } else {
            args.push('-crf', crf);
            addExp(`-crf ${crf}`, 'Постоянный уровень визуального качества (меньше — выше качество)');
          }
        } else {
          const br = (els.videoBitrate.value || '8000') + 'k';
          args.push('-b:v', br);
          const mr = Number(els.videoMaxrate.value);
          const bs = Number(els.videoBufsize.value);
          if (mr > 0) args.push('-maxrate', mr + 'k');
          if (bs > 0) args.push('-bufsize', bs + 'k');
          addExp(`-b:v ${br}`, 'Целевой видеобитрейт');
        }

        // Explicit color metadata tags (crucial against darkening!)
        if (colorPreset !== 'source') {
          if (colorPreset === 'rgb_lossless' && targetPixFmt !== 'auto') {
            args.push('-pix_fmt', targetPixFmt);
          }
          if (targetMatrix !== 'auto') args.push('-colorspace', targetMatrix);
          if (targetPrimaries !== 'auto') args.push('-color_primaries', targetPrimaries);
          if (targetTrc !== 'auto') args.push('-color_trc', targetTrc);
          if (targetRange !== 'auto') args.push('-color_range', targetRange);
          if (targetMatrix !== 'auto') {
            addExp(`-colorspace ${targetMatrix} -color_range ${targetRange}`, 'Метаданные цвета в заголовок файла, чтобы плееры правильно декодировали яркость и оттенки');
          }
        }
      }
    }

    // 7.9 Audio Codec, Multichannel 5.1/7.1, Bitrate & Filters
    if (mode !== 'gif') {
      if (ac === 'none') {
        args.push('-an');
        addExp('-an', 'Удалить аудиодорожку');
      } else if (ac === 'copy') {
        args.push('-c:a', 'copy');
        addExp('-c:a copy', 'Копировать аудио без перекодирования');
      } else {
        args.push('-c:a', ac);
        const info = AUDIO_CODEC_PRESETS[ac];

        if (info && info.experimental) {
          args.push('-strict', '-2');
          addExp('-strict -2', 'Разрешить экспериментальный кодек DTS (dca)');
        }

        // Bitrate from custom or preset
        const customBr = els.audioCustomBitrate.value.trim();
        const selectedOpt = els.audioPresetSelect.options[els.audioPresetSelect.selectedIndex];
        const presetBr = selectedOpt ? selectedOpt.dataset.bitrate : '';
        const finalBr = customBr || presetBr;

        if (finalBr && ac !== 'flac' && ac !== 'pcm_s16le') {
          args.push('-b:a', finalBr);
          addExp(`-c:a ${ac} -b:a ${finalBr}`, `Аудиокодек ${ac.toUpperCase()} с битрейтом ${finalBr}`);
        } else {
          addExp(`-c:a ${ac}`, `Аудиокодек ${ac.toUpperCase()}`);
        }

        // Channels (1 / 2 / 6 = 5.1 / 8 = 7.1) + авто-микс 5.1/7.1 -> Стерео при захвате экрана
        const isScreenDownmix = mode === 'screen' && els.captureAudioEnabled.value === 'dshow' && (els.dshowChannels.value === '6_to_2' || els.dshowChannels.value === '8_to_2');
        const chVal = isScreenDownmix ? '2' : els.audioChannels.value;
        if (chVal !== 'source') {
          args.push('-ac', chVal);
          const chName = chVal === '6' ? '5.1 (6 каналов)' : (chVal === '8' ? '7.1 (8 каналов)' : `${chVal} ch`);
          addExp(`-ac ${chVal}`, isScreenDownmix ? 'Микс входящего 5.1/7.1 звука в Стерео 2.0' : `Количество аудиоканалов на выходе: ${chName}`);
        }

        // Sample Rate
        if (els.audioSampleRate.value !== 'auto') {
          args.push('-ar', els.audioSampleRate.value);
          addExp(`-ar ${els.audioSampleRate.value}`, `Частота дискретизации ${els.audioSampleRate.value} Hz`);
        }

        // Audio Filters
        const aFilters = [];
        const vol = parseFloat(els.audioVolume.value);
        if (vol !== 1) {
          aFilters.push(`volume=${vol}`);
          addExp(`volume=${vol}`, 'Изменение громкости звука');
        }
        if (els.audioDenoise.checked) {
          aFilters.push('afftdn');
          addExp('afftdn', 'Подавление фонового шума');
        }
        if (els.audioLoudnorm.checked) {
          aFilters.push('loudnorm=I=-16:TP=-1.5:LRA=11');
          addExp('loudnorm', 'Выравнивание громкости по вещательному стандарту EBU R128');
        }
        if (isScreenDownmix) {
          aFilters.push('aresample=center_mix_level=0.8:lfe_mix_level=0.5');
          addExp('aresample=center_mix_level=0.8:lfe_mix_level=0.5', 'Сбалансированный даунмикс многоканального звука в стерео (сохраняет речь центрального канала и бас)');
        }
        if (els.audioUpmix51.checked) {
          aFilters.push('surround');
          addExp('surround', 'Апмикс стереосигнала в объёмный 5.1 Surround');
        }
        const spd = parseFloat(els.videoSpeed.value);
        if (spd !== 1 && mode !== 'audio' && mode !== 'screen') {
          if (spd === 0.5) aFilters.push('atempo=0.5');
          else if (spd <= 2) aFilters.push(`atempo=${spd}`);
          else aFilters.push('atempo=2.0,atempo=2.0');
        }
        if (aFilters.length) {
          args.push('-af', quoteArg(aFilters.join(','), shell));
        }
      }
    }

    // 7.10 Container flags & Extra
    if (els.flagStripMeta.checked) {
      args.push('-map_metadata', '-1');
      addExp('-map_metadata -1', 'Удаление всех метаданных (теги, даты, GPS)');
    }
    if (els.flagStripSubs.checked && mode !== 'audio' && mode !== 'gif') {
      args.push('-sn');
      addExp('-sn', 'Удаление дорожек субтитров');
    }
    if (els.flagFaststart.checked && ['mp4', 'mov', 'm4a'].includes(container) && mode !== 'screen') {
      args.push('-movflags', '+faststart');
      addExp('-movflags +faststart', 'Перенос заголовка moov в начало файла (мгновенное воспроизведение в браузере и Telegram)');
    }
    if (mode === 'screen' && container === 'mp4') {
      addVal('warn', 'При записи экрана в .mp4 обязательно нажимайте кнопку [q] в консоли для остановки (Ctrl+C повредит файл). Если нужна защита от сбоя света/зависания — выберите контейнер .mkv или .ts.');
    }

    if (els.customExtraFlags.value.trim()) {
      args.push(els.customExtraFlags.value.trim());
    }

    // 7.11 Output filename
    let outName = els.outputFile.value.trim() || `output.${container}`;
    const outFolder = els.inputFolderPath.value.trim().replace(/[\\/]+$/, '');
    const outSep = isBash ? '/' : '\\';
    if (mode !== 'screen' && mode !== 'concat' && !els.batchMode.checked && outFolder && !/[\\/]/.test(outName)) {
      outName = `${outFolder}${outSep}${outName}`;
    }

    if (mode === 'screen' && isBat) {
      const extMatch = outName.match(/(\.[a-zA-Z0-9]+)$/);
      const ext = extMatch ? extMatch[1] : '.' + container;
      const base = outName.replace(/\.[a-zA-Z0-9]+$/, '');
      outName = `"${base}_%stamp%${ext}"`;
    } else if (els.batchMode.checked && mode !== 'screen' && mode !== 'concat') {
      const ext = '.' + container;
      outName = isBash ? `"out/\${f%.*}${ext}"` : `"out\\%%~nf${ext}"`;
    } else {
      outName = quoteArg(outName, shell);
    }
    args.push(outName);

    // Build final string according to shell & 2-pass
    let finalCommand = '';
    const cmdLine = `ffmpeg ${args.join(' ')}`;

    if (els.rateMode.value === '2pass' && vc !== 'copy' && vc !== 'none' && mode !== 'audio' && mode !== 'gif') {
      const nullSink = isBash ? '/dev/null' : 'NUL';
      const pass1Args = args.slice(0, -1).concat(['-pass', '1', '-an', '-f', container === 'webm' ? 'webm' : 'mp4', nullSink]);
      const pass2Args = args.slice(0, -1).concat(['-pass', '2', outName]);
      const joiner = isBash ? ' && \\\n' : ' ^&\n';
      finalCommand = `ffmpeg ${pass1Args.join(' ')}${joiner}ffmpeg ${pass2Args.join(' ')}`;
      addExp('-pass 1 / -pass 2', 'Двухпроходное кодирование: 1-й проход анализирует сцены, 2-й идеально распределяет битрейт');
    } else {
      finalCommand = cmdLine;
    }

    // Wrap for .bat or batch mode
    if (isBat) {
      const lines = ['@echo off', 'chcp 65001 >nul'];
      if (mode === 'screen') {
        lines.push('for /f "tokens=2 delims==" %%I in (\'wmic os get localdatetime /value\') do set dt=%%I');
        lines.push('set "stamp=%dt:~0,4%-%dt:~4,2%-%dt:~6,2%_%dt:~8,2%-%dt:~10,2%"');
        lines.push('echo Идёт запись экрана... Для безопасной остановки нажмите клавишу [q]');
        lines.push(finalCommand);
        lines.push('pause');
      } else if (els.batchMode.checked && mode !== 'concat') {
        const mask = els.batchExt.value.trim() || '*.mp4';
        lines.push('if not exist "out" mkdir "out"');
        lines.push(`for %%f in (${mask}) do (`);
        lines.push(`  ${finalCommand}`);
        lines.push(')');
        lines.push('echo Готово! Файлы сохранены в папке "out".');
        lines.push('pause');
      } else {
        lines.push(finalCommand);
        lines.push('pause');
      }
      finalCommand = lines.join('\r\n');
    } else if (els.batchMode.checked && mode !== 'screen' && mode !== 'concat') {
      if (isBash) {
        finalCommand = `mkdir -p out && for f in ${els.batchExt.value.trim() || '*.mp4'}; do\n  ${finalCommand}\ndone`;
      } else {
        finalCommand = `mkdir out 2>nul & for %f in (${els.batchExt.value.trim() || '*.mp4'}) do ${finalCommand}`;
      }
    }

    renderOutput(finalCommand, explains, validations, args.length);
    return finalCommand;
  }

  function highlightCommand(raw) {
    return raw
      .split(/\r?\n/)
      .map((line) => {
        if (/^\s*(@echo|chcp|rem|#|echo|pause|mkdir|if |for |set )/i.test(line)) {
          return `<span class="tok-comment">${escapeHtml(line)}</span>`;
        }
        return escapeHtml(line)
          .replace(/\b(ffmpeg|ffprobe)\b/g, '<span class="tok-bin">$1</span>')
          .replace(/(\s|^)(-[a-zA-Z0-9_:]+)/g, '$1<span class="tok-flag">$2</span>')
          .replace(/(&quot;[^&]*&quot;)/g, '<span class="tok-str">$1</span>');
      })
      .join('\n');
  }

  function renderOutput(cmdText, explains, validations, tokenCount) {
    els.commandOutput.innerHTML = highlightCommand(cmdText);
    els.commandOutput.dataset.rawCommand = cmdText;
    els.tokenCountBadge.textContent = `${tokenCount} арг.`;

    // Validation items
    els.validationBox.innerHTML = '';
    validations.forEach((v) => {
      const div = document.createElement('div');
      div.className = `val-item val-item--${v.type}`;
      div.textContent = v.text;
      els.validationBox.appendChild(div);
    });

    // Explain items
    els.explainList.innerHTML = '';
    explains.forEach((item) => {
      const li = document.createElement('li');
      const flagSpan = document.createElement('span');
      flagSpan.className = 'explain-flag';
      flagSpan.textContent = item.flag;
      const textSpan = document.createElement('span');
      textSpan.className = 'explain-text';
      textSpan.textContent = item.text;
      li.appendChild(flagSpan);
      li.appendChild(textSpan);
      els.explainList.appendChild(li);
    });
  }

  // -----------------------------
  // 8. Готовые пресеты (Quick Start)
  // -----------------------------
  function setMode(mode) {
    state.mode = mode;
    els.modeTabs.forEach((t) => {
      const active = t.dataset.mode === mode;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
  }

  function setColorPreset(presetName) {
    state.colorPreset = presetName;
    els.colorRadios.forEach((r) => {
      r.checked = r.value === presetName;
    });
  }

  function applyQuickPreset(name) {
    els.quickPresets.forEach((c) => c.classList.toggle('is-active', c.dataset.preset === name));

    // Базовый сброс таймкодов и доп. фильтров
    els.timeStart.value = '';
    els.timeEnd.value = '';
    els.timeDuration.value = '';
    els.batchMode.checked = false;
    els.extraAudioInput.value = '';
    els.watermarkFile.value = '';
    els.cropFilter.value = '';
    els.videoRotate.value = 'none';
    els.videoSpeed.value = '1';
    els.filterDeinterlace.checked = false;
    els.filterDenoise.checked = false;
    els.audioCustomBitrate.value = '';
    els.audioUpmix51.checked = false;
    els.videoScale.value = 'source';
    els.outputFps.value = 'source';
    els.videoTune.value = 'none';
    els.swsFlags.value = 'lanczos+accurate_rnd+full_chroma_int';

    if (name === 'screen_bt709') {
      setMode('screen');
      els.screenEngine.value = 'gdigrab';
      els.screenTarget.value = 'desktop';
      els.screenFps.value = '30';
      els.captureAudioEnabled.value = 'dshow';
      els.dshowChannels.value = '2';
      setColorPreset('bt709_tv');
      els.pixFmt.value = 'auto';
      els.colorRange.value = 'auto';
      els.colorMatrix.value = 'auto';
      els.colorTrc.value = 'auto';
      els.swsFlags.value = 'bilinear';
      els.videoCodec.value = 'libx264';
      els.rateMode.value = 'crf';
      els.crfSlider.value = '18';
      els.encoderPreset.value = 'ultrafast';
      els.videoTune.value = 'none';
      els.audioCodec.value = 'aac';
      populateAudioPresets();
      els.audioPresetSelect.value = 'aac_192k';
      els.audioChannels.value = '2';
      els.outputContainer.value = 'mp4';
      els.outputFile.value = 'capture.mp4';
    } else if (name === 'screen_444') {
      setMode('screen');
      els.screenEngine.value = 'gdigrab';
      els.screenFps.value = '30';
      els.captureAudioEnabled.value = 'dshow';
      setColorPreset('bt709_444');
      els.pixFmt.value = 'auto';
      els.swsFlags.value = 'bilinear';
      els.videoCodec.value = 'libx264';
      els.rateMode.value = 'crf';
      els.crfSlider.value = '15';
      els.encoderPreset.value = 'ultrafast';
      els.videoTune.value = 'none';
      els.audioCodec.value = 'aac';
      populateAudioPresets();
      els.audioPresetSelect.value = 'aac_256k';
      els.audioChannels.value = '2';
      els.outputContainer.value = 'mkv';
      els.outputFile.value = 'capture_444.mkv';
    } else if (name === 'screen_rgb') {
      setMode('screen');
      els.screenEngine.value = 'gdigrab';
      els.screenFps.value = '30';
      els.captureAudioEnabled.value = 'dshow';
      setColorPreset('rgb_lossless');
      els.pixFmt.value = 'auto';
      els.swsFlags.value = 'bilinear';
      els.videoCodec.value = 'libx264rgb';
      els.rateMode.value = 'crf';
      els.crfSlider.value = '0';
      els.encoderPreset.value = 'ultrafast';
      els.videoTune.value = 'none';
      els.audioCodec.value = 'flac';
      populateAudioPresets();
      els.audioChannels.value = '2';
      els.outputContainer.value = 'mkv';
      els.outputFile.value = 'capture_rgb_lossless.mkv';
    } else if (name === 'cut_copy') {
      setMode('cut');
      els.inputFile.value = 'input.mp4';
      els.timeStart.value = '00:01:00';
      els.timeEnd.value = '00:02:30';
      els.seekPrecision.value = 'fast';
      setColorPreset('source');
      els.videoCodec.value = 'copy';
      els.audioCodec.value = 'copy';
      populateAudioPresets();
      els.outputContainer.value = 'mp4';
      els.outputFile.value = 'clip_cut.mp4';
    } else if (name === 'web_compress') {
      setMode('convert');
      els.inputFile.value = 'raw_video.mkv';
      setColorPreset('bt709_tv');
      els.videoCodec.value = 'libx264';
      els.rateMode.value = 'crf';
      els.crfSlider.value = '23';
      els.encoderPreset.value = 'slow';
      els.videoScale.value = '1920:-2';
      els.audioCodec.value = 'aac';
      populateAudioPresets();
      els.audioPresetSelect.value = 'aac_192k';
      els.audioChannels.value = '2';
      els.flagFaststart.checked = true;
      els.outputContainer.value = 'mp4';
      els.outputFile.value = 'web_ready.mp4';
    } else if (name === 'audio_eac3_51') {
      setMode('audio');
      els.inputFile.value = 'movie_or_master.mkv';
      els.audioCodec.value = 'eac3';
      populateAudioPresets();
      els.audioPresetSelect.value = 'eac3_640k';
      els.audioChannels.value = '6';
      els.audioSampleRate.value = '48000';
      els.outputContainer.value = 'eac3';
      els.outputFile.value = 'audio_51.eac3';
    } else if (name === 'audio_aac_71') {
      setMode('audio');
      els.inputFile.value = 'master_71.mkv';
      els.audioCodec.value = 'aac';
      populateAudioPresets();
      els.audioPresetSelect.value = 'aac_512k';
      els.audioChannels.value = '8';
      els.audioSampleRate.value = '48000';
      els.outputContainer.value = 'm4a';
      els.outputFile.value = 'audio_71.m4a';
    } else if (name === 'hdr_to_sdr') {
      setMode('convert');
      els.inputFile.value = 'hdr_source.mkv';
      setColorPreset('hdr_sdr');
      els.videoCodec.value = 'libx264';
      els.rateMode.value = 'crf';
      els.crfSlider.value = '18';
      els.encoderPreset.value = 'medium';
      els.audioCodec.value = 'copy';
      populateAudioPresets();
      els.outputContainer.value = 'mp4';
      els.outputFile.value = 'sdr_converted.mp4';
    } else if (name === 'gif_hq') {
      setMode('gif');
      els.inputFile.value = 'clip.mp4';
      els.timeStart.value = '00:00:02';
      els.timeDuration.value = '5';
      els.outputFps.value = '15';
      els.videoScale.value = 'custom';
      els.customScale.value = '720:-1';
      els.outputContainer.value = 'gif';
      els.outputFile.value = 'animation.gif';
    }

    syncUI();
    buildCommand();
  }

  // -----------------------------
  // 9. Пользовательские пресеты (localStorage)
  // -----------------------------
  const STORAGE_KEY = 'ffmpeg_studio_user_presets_v1';

  function getUserPresets() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveUserPresets(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function collectSnapshot() {
    const snap = { mode: state.mode, shell: state.shell, colorPreset: state.colorPreset, fields: {} };
    document.querySelectorAll('input, select, textarea').forEach((el) => {
      if (!el.id) return;
      snap.fields[el.id] = el.type === 'checkbox' ? el.checked : el.value;
    });
    return snap;
  }

  function applySnapshot(snap) {
    if (!snap) return;
    setMode(snap.mode || 'screen');
    state.shell = snap.shell || 'cmd';
    els.shellTabs.forEach((t) => {
      const active = t.dataset.shell === state.shell;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    setColorPreset(snap.colorPreset || 'bt709_tv');

    if (snap.fields.audioCodec) {
      els.audioCodec.value = snap.fields.audioCodec;
      populateAudioPresets();
    }
    Object.keys(snap.fields).forEach((id) => {
      const el = $(id);
      if (!el) return;
      if (el.type === 'checkbox') el.checked = Boolean(snap.fields[id]);
      else el.value = snap.fields[id];
    });
    syncUI();
    buildCommand();
  }

  function renderUserPresets() {
    const list = getUserPresets();
    els.userPresetsList.innerHTML = '';

    if (list.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'user-presets-title';
      empty.textContent = 'Нет сохранённых — нажмите «Сохранить пресет» или импортируйте .json';
      els.userPresetsList.appendChild(empty);
      return;
    }

    list.forEach((p, idx) => {
      const pill = document.createElement('div');
      pill.className = 'user-preset-pill';

      const loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.textContent = p.name;
      loadBtn.addEventListener('click', () => {
        applySnapshot(p.data);
        showToast(`Загружен пресет «${p.name}»`);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'del-preset';
      delBtn.textContent = '×';
      delBtn.title = 'Удалить пресет';
      delBtn.addEventListener('click', () => {
        const next = getUserPresets().filter((_, i) => i !== idx);
        saveUserPresets(next);
        renderUserPresets();
      });

      pill.appendChild(loadBtn);
      pill.appendChild(delBtn);
      els.userPresetsList.appendChild(pill);
    });
  }

  els.exportPresetsBtn.addEventListener('click', () => {
    const list = getUserPresets();
    if (!list.length) {
      showToast('Сначала сохраните хотя бы один пресет');
      return;
    }
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ffmpeg_presets.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Пресеты экспортированы в ffmpeg_presets.json');
  });

  els.importPresetsBtn.addEventListener('click', () => {
    els.importPresetFile.click();
  });

  els.importPresetFile.addEventListener('change', () => {
    const file = els.importPresetFile.files && els.importPresetFile.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '[]'));
        if (!Array.isArray(parsed)) throw new Error('Неверный формат');
        const merged = [...getUserPresets(), ...parsed.filter((x) => x && x.name && x.data)];
        saveUserPresets(merged);
        renderUserPresets();
        showToast(`Импортировано пресетов: ${parsed.length}`);
      } catch (e) {
        showToast('Ошибка: выберите корректный файл ffmpeg_presets.json');
      }
      els.importPresetFile.value = '';
    };
    reader.readAsText(file);
  });

  // -----------------------------
  // 10. Привязка событий
  // -----------------------------
  els.modeTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      setMode(tab.dataset.mode);
      if (state.mode === 'audio') {
        const ext = AUDIO_CODEC_PRESETS[els.audioCodec.value]?.ext || 'eac3';
        els.outputContainer.value = ext;
        updateFileExtension(ext);
      } else if (state.mode === 'gif') {
        els.outputContainer.value = 'gif';
        updateFileExtension('gif');
      } else if (els.outputContainer.value === 'gif' || ['eac3', 'ac3', 'm4a', 'dts', 'opus', 'mp3', 'flac', 'wav'].includes(els.outputContainer.value)) {
        els.outputContainer.value = 'mp4';
        updateFileExtension('mp4');
      }
      syncUI();
      buildCommand();
    });
  });

  els.shellTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.shell = tab.dataset.shell;
      els.shellTabs.forEach((t) => {
        const active = t.dataset.shell === state.shell;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      buildCommand();
    });
  });

  els.quickPresets.forEach((chip) => {
    chip.addEventListener('click', () => applyQuickPreset(chip.dataset.preset));
  });

  els.colorRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      state.colorPreset = radio.value;
      if (radio.value === 'rgb_lossless' && els.videoCodec.value === 'libx264') {
        els.videoCodec.value = 'libx264rgb';
      } else if (radio.value !== 'rgb_lossless' && els.videoCodec.value === 'libx264rgb') {
        els.videoCodec.value = 'libx264';
      }
      syncUI();
      buildCommand();
    });
  });

  els.audioCodec.addEventListener('change', () => {
    populateAudioPresets(false);
    syncUI();
    buildCommand();
  });

  els.outputContainer.addEventListener('change', () => {
    updateFileExtension(els.outputContainer.value);
    syncUI();
    buildCommand();
  });

  els.resetEqBtn.addEventListener('click', () => {
    els.eqBrightness.value = '0';
    els.eqContrast.value = '1';
    els.eqGamma.value = '1';
    els.eqSaturation.value = '1';
    syncUI();
    buildCommand();
  });

  // Live update on all inputs/selects
  document.querySelector('.controls-pane').addEventListener('input', () => {
    syncUI();
    buildCommand();
  });
  document.querySelector('.controls-pane').addEventListener('change', () => {
    syncUI();
    buildCommand();
  });

  // Action buttons
  els.copyCmdBtn.addEventListener('click', () => {
    const raw = els.commandOutput.dataset.rawCommand || '';
    copyText(raw, 'Команда FFmpeg скопирована!');
  });

  els.downloadBatBtn.addEventListener('click', () => {
    const prevShell = state.shell;
    state.shell = 'bat';
    const batContent = buildCommand();
    state.shell = prevShell;
    buildCommand();

    const blob = new Blob([batContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = state.mode === 'screen' ? 'record_screen.bat' : 'run_ffmpeg.bat';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Файл .bat скачан');
  });

  els.saveUserPresetBtn.addEventListener('click', () => {
    const name = prompt('Название вашего пресета:', `Мой пресет (${state.mode})`);
    if (!name || !name.trim()) return;
    const list = getUserPresets();
    list.push({ name: name.trim(), data: collectSnapshot() });
    saveUserPresets(list);
    renderUserPresets();
    showToast(`Пресет «${name.trim()}» сохранён`);
  });

  els.resetAllBtn.addEventListener('click', () => {
    applyQuickPreset('screen_bt709');
    showToast('Настройки сброшены к эталону BT.709');
  });

  els.diagCopyBtns.forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy, 'Команда диагностики скопирована'));
  });

  // -----------------------------
  // Загрузка / Drag & Drop локального файла и чтение метаданных
  // -----------------------------
  function formatBytes(bytes) {
    if (!bytes) return '0 Б';
    const units = ['Б', 'КБ', 'МБ', 'ГБ'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    return `${(bytes / Math.pow(1024, i)).toFixed(i > 1 ? 2 : 0)} ${units[i]}`;
  }

  function formatDuration(sec) {
    if (!isFinite(sec) || sec <= 0) return '';
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }

  function handlePickedFile(file) {
    if (!file) return;
    els.inputFile.value = file.name;

    // Автоматическое имя выходного файла без перезаписи исходного
    const ext = els.outputContainer.value || 'mp4';
    const baseName = file.name.replace(/\.[^.]+$/, '');
    const suffix = state.mode === 'cut' ? '_cut' : (state.mode === 'audio' ? '_audio' : '_out');
    els.outputFile.value = `${baseName}${suffix}.${ext}`;

    renderFileMeta(file, null, null);

    // Пробуем считать длительность и разрешение локального файла через браузер
    const isAudioOnlyFile = file.type.startsWith('audio/');
    const mediaEl = document.createElement(isAudioOnlyFile ? 'audio' : 'video');
    mediaEl.preload = 'metadata';
    const objUrl = URL.createObjectURL(file);

    if (!isAudioOnlyFile) {
      if (els.localVideoPreview.dataset.prevUrl) {
        URL.revokeObjectURL(els.localVideoPreview.dataset.prevUrl);
      }
      els.localVideoPreview.src = objUrl;
      els.localVideoPreview.dataset.prevUrl = objUrl;
      els.localPreviewWrap.classList.remove('is-hidden');
    } else {
      els.localPreviewWrap.classList.add('is-hidden');
    }

    const cleanup = () => { if (isAudioOnlyFile) URL.revokeObjectURL(objUrl); };
    mediaEl.addEventListener('loadedmetadata', () => {
      const sec = Math.floor(mediaEl.duration || 0);
      const dur = formatDuration(sec);
      const res = (!isAudioOnlyFile && mediaEl.videoWidth)
        ? `${mediaEl.videoWidth}×${mediaEl.videoHeight}`
        : null;
      if (sec > 0) {
        setTimelineMax(sec);
        els.rangeStartSlider.value = '0';
        els.rangeEndSlider.value = String(sec);
        updateRangeFill();
      }
      renderFileMeta(file, dur, res);
      cleanup();
    }, { once: true });
    mediaEl.addEventListener('error', cleanup, { once: true });
    mediaEl.src = objUrl;

    syncUI();
    buildCommand();
    showToast(`Выбран файл: ${file.name}`);
  }

  function renderFileMeta(file, dur, res) {
    els.fileMetaBar.classList.remove('is-hidden');
    els.fileMetaBar.innerHTML = '';

    const addPill = (text, accent = false) => {
      const span = document.createElement('span');
      span.className = accent ? 'meta-pill meta-pill--accent' : 'meta-pill';
      span.textContent = text;
      els.fileMetaBar.appendChild(span);
    };

    addPill(file.name, true);
    addPill(formatBytes(file.size));
    if (res) addPill(res);
    if (dur) {
      addPill(`Длительность: ${dur}`);
      const fillEndBtn = document.createElement('button');
      fillEndBtn.type = 'button';
      fillEndBtn.className = 'btn btn--ghost btn--sm';
      fillEndBtn.textContent = 'Подставить в конец (-to)';
      fillEndBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        els.timeEnd.value = dur;
        els.timeDuration.value = '';
        buildCommand();
        showToast(`Конец отрезка установлен на ${dur}`);
      });
      els.fileMetaBar.appendChild(fillEndBtn);
    }
  }

  els.filePickerBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    els.filePickerInput.click();
  });

  els.fileDropZone.addEventListener('click', () => {
    els.filePickerInput.click();
  });

  els.fileDropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      els.filePickerInput.click();
    }
  });

  els.filePickerInput.addEventListener('change', () => {
    if (els.filePickerInput.files && els.filePickerInput.files[0]) {
      handlePickedFile(els.filePickerInput.files[0]);
    }
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    els.fileDropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      els.fileDropZone.classList.add('is-dragover');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    els.fileDropZone.addEventListener(evt, (e) => {
      e.preventDefault();
      e.stopPropagation();
      els.fileDropZone.classList.remove('is-dragover');
    });
  });

  els.fileDropZone.addEventListener('drop', (e) => {
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files[0]) {
      handlePickedFile(files[0]);
    }
  });

  // -----------------------------
  // Универсальный список аудиоустройств (браузер + импорт ffmpeg -list_devices)
  // -----------------------------
  const DEVICES_STORAGE_KEY = 'ffmpeg_studio_audio_devices_v2';
  const DEFAULT_DEVICES = [
    'Стерео микшер (Realtek(R) Audio)',
    'Stereo Mix (Realtek High Definition Audio)'
  ];

  function cleanBrowserDeviceLabel(label) {
    return String(label || '')
      .replace(/^(По умолчанию|Связь|Default|Communications)\s*-\s*/i, '')
      .replace(/\s*\([0-9a-fA-F]{4}:[0-9a-fA-F]{4}\)\s*$/g, '')
      .trim();
  }

  function loadAudioDevices() {
    try {
      const raw = localStorage.getItem(DEVICES_STORAGE_KEY);
      const list = raw ? JSON.parse(raw).map(cleanBrowserDeviceLabel).filter(Boolean) : [];
      const merged = Array.from(new Set([...DEFAULT_DEVICES, ...list]));
      return merged;
    } catch (e) {
      return DEFAULT_DEVICES.slice();
    }
  }

  function saveAudioDevices(list) {
    try {
      localStorage.setItem(DEVICES_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function populateDeviceSelects(devices, selectTargetVal) {
    const prevMain = selectTargetVal || els.dshowAudioDevice.value.trim();
    const prevMic = els.dshowMicSelect.value;

    els.dshowDeviceSelect.innerHTML = '';
    devices.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.dshowDeviceSelect.appendChild(opt);
    });
    const customOpt = document.createElement('option');
    customOpt.value = '__custom__';
    customOpt.textContent = '— Ввести имя вручную ниже —';
    els.dshowDeviceSelect.appendChild(customOpt);

    if (devices.includes(prevMain)) {
      els.dshowDeviceSelect.value = prevMain;
    } else {
      els.dshowDeviceSelect.value = '__custom__';
    }

    els.dshowMicSelect.innerHTML = '<option value="">Не использовать</option>';
    devices.forEach((name) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = name;
      els.dshowMicSelect.appendChild(opt);
    });
    const customMic = document.createElement('option');
    customMic.value = '__custom__';
    customMic.textContent = '— Ввести микрофон вручную —';
    els.dshowMicSelect.appendChild(customMic);
    if (prevMic && Array.from(els.dshowMicSelect.options).some((o) => o.value === prevMic)) {
      els.dshowMicSelect.value = prevMic;
    }
  }

  els.dshowDeviceSelect.addEventListener('change', () => {
    if (els.dshowDeviceSelect.value !== '__custom__') {
      els.dshowAudioDevice.value = els.dshowDeviceSelect.value;
    }
    buildCommand();
  });

  els.dshowAudioDevice.addEventListener('input', () => {
    const val = els.dshowAudioDevice.value.trim();
    const hasMatch = Array.from(els.dshowDeviceSelect.options).some((o) => o.value === val);
    els.dshowDeviceSelect.value = hasMatch ? val : '__custom__';
  });

  els.dshowMicSelect.addEventListener('change', () => {
    syncUI();
    buildCommand();
  });

  els.toggleDshowImportBtn.addEventListener('click', () => {
    els.dshowImportBox.classList.toggle('is-hidden');
  });

  els.parseDshowImportBtn.addEventListener('click', () => {
    const raw = els.dshowImportText.value;
    const found = [];
    const regex = /"([^"]+)"\s*\(audio\)/gi;
    let m;
    while ((m = regex.exec(raw)) !== null) {
      if (m[1] && !m[1].startsWith('@device_')) found.push(m[1]);
    }
    // Если старый формат FFmpeg под заголовком DirectShow audio devices
    if (!found.length) {
      raw.split(/\r?\n/).forEach((line) => {
        const q = line.match(/"([^"]+)"/);
        if (q && q[1] && !q[1].startsWith('@device_')) found.push(q[1]);
      });
    }
    if (!found.length) {
      showToast('Не найдено аудиоустройств в тексте');
      return;
    }
    const merged = Array.from(new Set([...loadAudioDevices(), ...found]));
    saveAudioDevices(merged);
    populateDeviceSelects(merged, found[0]);
    els.dshowAudioDevice.value = found[0];
    els.dshowImportBox.classList.add('is-hidden');
    buildCommand();
    showToast(`Добавлено устройств: ${found.length}`);
  });

  els.scanBrowserAudioBtn.addEventListener('click', async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      els.dshowImportBox.classList.remove('is-hidden');
      showToast('На локальном file:// браузер скрывает устройства — используйте «Импорт из FFmpeg»');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      const devs = await navigator.mediaDevices.enumerateDevices();
      const audioInputs = Array.from(new Set(
        devs
          .filter((d) => d.kind === 'audioinput' && d.label)
          .map((d) => cleanBrowserDeviceLabel(d.label))
          .filter(Boolean)
      ));
      if (!audioInputs.length) {
        els.dshowImportBox.classList.remove('is-hidden');
        showToast('Список пуст — вставьте вывод ffmpeg -list_devices');
        return;
      }
      const merged = Array.from(new Set([...loadAudioDevices(), ...audioInputs]));
      saveAudioDevices(merged);
      populateDeviceSelects(merged, audioInputs[0]);
      els.dshowAudioDevice.value = audioInputs[0];
      buildCommand();
      showToast(`Найдено аудиоустройств: ${audioInputs.length}`);
    } catch (err) {
      els.dshowImportBox.classList.remove('is-hidden');
      showToast('Доступ запрещён — вставьте вывод ffmpeg -list_devices');
    }
  });

  // -----------------------------
  // Виджет времени: двойной ползунок, кнопки шага и предпросмотр
  // -----------------------------
  function parseTimeToSec(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    if (/^\d+(\.\d+)?$/.test(s)) return Math.max(0, Math.round(Number(s)));
    const parts = s.split(':').map(Number);
    if (parts.some((n) => isNaN(n))) return null;
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + Math.round(parts[2]);
    if (parts.length === 2) return parts[0] * 60 + Math.round(parts[1]);
    return null;
  }

  function setTimelineMax(maxSec) {
    const m = Math.max(10, Number(maxSec) || 600);
    els.rangeStartSlider.max = String(m);
    els.rangeEndSlider.max = String(m);
    if (Number(els.rangeEndSlider.value) > m || els.timeEnd.value === '') {
      els.rangeEndSlider.value = String(m);
    }
    updateRangeFill();
  }

  function updateRangeFill() {
    const max = Number(els.rangeEndSlider.max) || 600;
    const s = Number(els.rangeStartSlider.value);
    const e = Number(els.rangeEndSlider.value);
    const leftPct = (s / max) * 100;
    const rightPct = (e / max) * 100;
    els.rangeFillBar.style.left = `${leftPct}%`;
    els.rangeFillBar.style.width = `${Math.max(0, rightPct - leftPct)}%`;
    els.rangeStartReadout.textContent = formatDuration(s) || '00:00:00';
    els.rangeEndReadout.textContent = formatDuration(e) || '00:00:00';
  }

  els.timeScaleMax.addEventListener('change', () => {
    setTimelineMax(els.timeScaleMax.value);
  });

  els.rangeStartSlider.addEventListener('input', () => {
    let s = Number(els.rangeStartSlider.value);
    const e = Number(els.rangeEndSlider.value);
    if (s >= e) {
      s = Math.max(0, e - 1);
      els.rangeStartSlider.value = String(s);
    }
    els.timeStart.value = s > 0 ? (formatDuration(s) || '00:00:00') : '';
    updateRangeFill();
    buildCommand();
  });

  els.rangeEndSlider.addEventListener('input', () => {
    const s = Number(els.rangeStartSlider.value);
    let e = Number(els.rangeEndSlider.value);
    const max = Number(els.rangeEndSlider.max);
    if (e <= s) {
      e = Math.min(max, s + 1);
      els.rangeEndSlider.value = String(e);
    }
    els.timeEnd.value = e < max ? formatDuration(e) : '';
    els.timeDuration.value = '';
    updateRangeFill();
    buildCommand();
  });

  [els.timeStart, els.timeEnd].forEach((inp) => {
    inp.addEventListener('input', () => {
      const sSec = parseTimeToSec(els.timeStart.value);
      const eSec = parseTimeToSec(els.timeEnd.value);
      const max = Number(els.rangeEndSlider.max) || 600;
      if (sSec !== null) els.rangeStartSlider.value = String(Math.min(max, sSec));
      else if (!els.timeStart.value.trim()) els.rangeStartSlider.value = '0';
      if (eSec !== null) els.rangeEndSlider.value = String(Math.min(max, eSec));
      else if (!els.timeEnd.value.trim()) els.rangeEndSlider.value = String(max);
      updateRangeFill();
    });
  });

  document.querySelectorAll('.time-step-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = $(btn.dataset.target);
      if (!target) return;
      if (btn.dataset.delta === 'clear') {
        target.value = '';
      } else {
        const cur = parseTimeToSec(target.value) || 0;
        const next = Math.max(0, cur + Number(btn.dataset.delta));
        target.value = formatDuration(next) || '00:00:00';
      }
      const sSec = parseTimeToSec(els.timeStart.value);
      const eSec = parseTimeToSec(els.timeEnd.value);
      if (sSec !== null) els.rangeStartSlider.value = String(Math.min(Number(els.rangeStartSlider.max), sSec));
      if (eSec !== null) els.rangeEndSlider.value = String(Math.min(Number(els.rangeEndSlider.max), eSec));
      updateRangeFill();
      buildCommand();
    });
  });

  document.querySelectorAll('.timer-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      els.timeDuration.value = chip.dataset.duration;
      if (chip.dataset.duration) els.timeEnd.value = '';
      buildCommand();
    });
  });

  els.markStartFromVideoBtn.addEventListener('click', () => {
    const t = Math.floor(els.localVideoPreview.currentTime || 0);
    const str = formatDuration(t) || '00:00:00';
    els.timeStart.value = str;
    els.rangeStartSlider.value = String(t);
    updateRangeFill();
    buildCommand();
    showToast(`Начало отрезка: ${str}`);
  });

  els.markEndFromVideoBtn.addEventListener('click', () => {
    const t = Math.floor(els.localVideoPreview.currentTime || 0);
    const str = formatDuration(t) || '00:00:00';
    els.timeEnd.value = str;
    els.timeDuration.value = '';
    els.rangeEndSlider.value = String(t);
    updateRangeFill();
    buildCommand();
    showToast(`Конец отрезка: ${str}`);
  });

  // -----------------------------
  // 11. Инициализация при запуске
  // -----------------------------
  populateDeviceSelects(loadAudioDevices());
  populateAudioPresets(false);
  applyQuickPreset('screen_bt709');
  updateRangeFill();
  renderUserPresets();
})();
