/* ==========================================================================
   ACOUSTIC.LAB — КАТАЛОГ МОДЕЛЕЙ РФ, DIY-РЕДАКТОР И СМЕТА ПРОЕКТА
   Подключается до acoustic-engine.js и app.js
   ========================================================================== */
const AcousticCatalog = (() => {
  const STORAGE_KEY = 'acoustic_atmos_custom_catalog_v1';
  const OCTAVE_BANDS = [63, 125, 250, 500, 1000, 2000, 4000, 8000];

  const CATEGORIES = {
    corner_trap: {
      id: 'corner_trap',
      label: 'Угловые бас-ловушки',
      shortLabel: 'Бас-ловушки',
      defaultUnit: 'шт'
    },
    wall_absorber: {
      id: 'wall_absorber',
      label: 'Стеновые поглотители',
      shortLabel: 'Стеновые панели',
      defaultUnit: 'шт'
    },
    ceiling_cloud: {
      id: 'ceiling_cloud',
      label: 'Потолочные облака',
      shortLabel: 'Облака',
      defaultUnit: 'шт'
    },
    diffuser: {
      id: 'diffuser',
      label: 'Акустические диффузоры',
      shortLabel: 'Диффузоры',
      defaultUnit: 'шт'
    },
    base_material: {
      id: 'base_material',
      label: 'Базовая отделка и ЗИ',
      shortLabel: 'Отделка (₽/м²)',
      defaultUnit: 'м²'
    }
  };

  const DEFAULT_SELECTED_MODELS = {
    corner_trap: 'ct_vpr_superchunk_1200',
    wall_absorber: 'wa_acoustic_fabric_100',
    ceiling_cloud: 'cc_ecophon_cloud_1200',
    diffuser: 'df_qrd7_wood_600',
    base_wall: 'bm_drywall_frame',
    base_floor: 'bm_carpet_cinema',
    base_ceiling: 'bm_ceiling_gypsum'
  };

  const WALL_TYPE_TO_MODEL = {
    broadband: 'wa_acoustic_fabric_100',
    perforated: 'wa_mdf_perforated_45',
    pet: 'wa_pet_felt_24'
  };

  const WALL_BASE_TO_MODEL = {
    drywall: 'bm_drywall_frame',
    brick: 'bm_brick_plaster',
    concrete: 'bm_concrete_paint',
    glass: 'bm_glass_wall'
  };

  const FLOOR_BASE_TO_MODEL = {
    carpet: 'bm_carpet_cinema',
    hardwood: 'bm_hardwood_floor'
  };

  const DEFAULT_MODELS = [
    // =========================================================================
    // 1. УГЛОВЫЕ БАС-ЛОВУШКИ (corner_trap)
    // =========================================================================
    {
      id: 'ct_vpr_superchunk_1200',
      category: 'corner_trap',
      name: 'Угловой Суперчанк 1200×450×450 (минвата 60 кг/м³)',
      brand: 'Acoustic Group / Проф. монтаж (РФ)',
      description: 'Треугольная угловая бас-ловушка из базальтовых плит высокой плотности с каркасом и акустической тканью (диапазон 40–250 Гц).',
      dimensionsMm: { width: 450, height: 1200, depth: 450 },
      weightKg: 14.0,
      mount: 'Угловой зажим в стык стен',
      unit: 'шт',
      packQty: 1,
      priceRub: 6900,
      isReferencePrice: true,
      alpha: { 63: 0.65, 125: 0.86, 250: 0.78, 500: 0.64, 1000: 0.52, 2000: 0.46, 4000: 0.42, 8000: 0.40 },
      renderStyle: 'trap',
      shopUrl: '',
      searchQuery: 'угловая басовая ловушка минвата 1200х450х450 купить РФ',
      isCustom: false
    },
    {
      id: 'ct_echoton_bass_foam',
      category: 'corner_trap',
      name: 'Бас-ловушка Echoton Bass Trap 300×300×1000',
      brand: 'Echoton (РФ)',
      description: 'Треугольная ловушка из открытоячеистого акустического пенополиуретана (ППУ) повышенной плотности 30 кг/м³.',
      dimensionsMm: { width: 300, height: 1000, depth: 300 },
      weightKg: 2.4,
      mount: 'Монтажный клей / липучка',
      unit: 'шт',
      packQty: 1,
      priceRub: 2450,
      isReferencePrice: true,
      alpha: { 63: 0.22, 125: 0.48, 250: 0.72, 500: 0.84, 1000: 0.86, 2000: 0.82, 4000: 0.78, 8000: 0.75 },
      renderStyle: 'trap',
      shopUrl: '',
      searchQuery: 'Echoton Bass Trap угловая бас ловушка купить',
      isCustom: false
    },
    {
      id: 'ct_foam_xl_420',
      category: 'corner_trap',
      name: 'Угловой бас-поглотитель ППУ XL 420×420×1000',
      brand: 'SoundGuard / Acoustic Foam (РФ)',
      description: 'Увеличенный угловой блок ППУ со скошенной гранью для снижения гула в области 100–250 Гц.',
      dimensionsMm: { width: 420, height: 1000, depth: 420 },
      weightKg: 3.8,
      mount: 'Полимерный клей / Z-крючки',
      unit: 'шт',
      packQty: 1,
      priceRub: 3800,
      isReferencePrice: true,
      alpha: { 63: 0.34, 125: 0.62, 250: 0.80, 500: 0.86, 1000: 0.88, 2000: 0.85, 4000: 0.80, 8000: 0.76 },
      renderStyle: 'trap',
      shopUrl: '',
      searchQuery: 'бас ловушка 420х420х1000 поролон купить',
      isCustom: false
    },
    {
      id: 'ct_vpr_membrane_pro',
      category: 'corner_trap',
      name: 'Мембранная НЧ-ловушка VPR / Helmholtz 1200×600×140',
      brand: 'Шуманет / Студийный модуль (РФ)',
      description: 'Резонансно-мембранный НЧ-поглотитель со стальным/массивным демпфированным листом для прицельной работы на 40–125 Гц.',
      dimensionsMm: { width: 600, height: 1200, depth: 140 },
      weightKg: 21.5,
      mount: 'Усиленные угловые анкеры',
      unit: 'шт',
      packQty: 1,
      priceRub: 14900,
      isReferencePrice: true,
      alpha: { 63: 0.78, 125: 0.92, 250: 0.68, 500: 0.42, 1000: 0.30, 2000: 0.24, 4000: 0.20, 8000: 0.18 },
      renderStyle: 'trap',
      shopUrl: '',
      searchQuery: 'мембранный поглотитель VPR бас ловушка купить',
      isCustom: false
    },
    {
      id: 'ct_diy_superchunk',
      category: 'corner_trap',
      name: 'DIY Суперчанк (Rockwool Акустик Баттс + ткань)',
      brand: 'DIY (Своими руками, РФ)',
      description: 'Самостоятельная сборка из треугольных сегментов минваты (45 кг/м³), бруска 40×40, спанбонда и рогожки.',
      dimensionsMm: { width: 450, height: 1200, depth: 450 },
      weightKg: 12.5,
      mount: 'Угловой крепёж к стене',
      unit: 'шт',
      packQty: 1,
      priceRub: 2600,
      isReferencePrice: true,
      alpha: { 63: 0.64, 125: 0.85, 250: 0.77, 500: 0.63, 1000: 0.50, 2000: 0.44, 4000: 0.40, 8000: 0.38 },
      renderStyle: 'trap',
      shopUrl: '',
      searchQuery: 'Rockwool Акустик Баттс купить минвата',
      isCustom: false
    },
    {
      id: 'ct_trap_slats_1200',
      category: 'corner_trap',
      name: 'Бас-ловушка с деревянными ламелями 1200×450×450',
      brand: 'Echoton / WoodAcoustic (РФ)',
      description: 'Комбинированная угловая НЧ-ловушка с фронтальными дубовыми ламелями для сохранения ВЧ-живости зала.',
      dimensionsMm: { width: 450, height: 1200, depth: 450 },
      weightKg: 16.5,
      mount: 'Угловой зажим в стык стен',
      unit: 'шт',
      packQty: 1,
      priceRub: 8900,
      isReferencePrice: true,
      alpha: { 63: 0.62, 125: 0.84, 250: 0.76, 500: 0.56, 1000: 0.42, 2000: 0.32, 4000: 0.25, 8000: 0.22 },
      renderStyle: 'trap_slats',
      shopUrl: '',
      searchQuery: 'басовая ловушка с деревянными ламелями купить РФ',
      isCustom: false
    },

    // =========================================================================
    // 2. СТЕНОВЫЕ ПОГЛОЩАЮЩИЕ ПАНЕЛИ (wall_absorber)
    // =========================================================================
    {
      id: 'wa_acoustic_fabric_100',
      category: 'wall_absorber',
      name: 'Панель базальт 100 мм + отступ 50 мм (ткань)',
      brand: 'Acoustic Group / Echoton Pro (РФ)',
      description: 'Широкополосная каркасная панель: базальтовая плита 50 кг/м³ толщиной 100 мм в акустической ткани Cara/рогожка.',
      dimensionsMm: { width: 600, height: 1200, depth: 100 },
      airGapMm: 50,
      weightKg: 8.4,
      mount: 'Z-планка + отступ 50 мм',
      unit: 'шт',
      packQty: 1,
      priceRub: 5400,
      isReferencePrice: true,
      alpha: { 63: 0.28, 125: 0.58, 250: 0.88, 500: 0.96, 1000: 0.98, 2000: 0.96, 4000: 0.92, 8000: 0.88 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'акустическая панель минвата в ткани 1200х600х100 купить',
      isCustom: false
    },
    {
      id: 'wa_acoustic_fabric_50',
      category: 'wall_absorber',
      name: 'Панель Acoustic Fabric 50 мм (минвата в ткани)',
      brand: 'Echoton / Decor Acoustic (РФ)',
      description: 'Тонкая каркасная панель с минеральной ватой 50 мм для боковых ранних отражений и тыла.',
      dimensionsMm: { width: 600, height: 1200, depth: 50 },
      weightKg: 5.6,
      mount: 'Скрытая Z-планка',
      unit: 'шт',
      packQty: 1,
      priceRub: 3900,
      isReferencePrice: true,
      alpha: { 63: 0.12, 125: 0.32, 250: 0.68, 500: 0.90, 1000: 0.95, 2000: 0.94, 4000: 0.90, 8000: 0.86 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'акустическая панель 1200х600х50 минвата ткань купить',
      isCustom: false
    },
    {
      id: 'wa_mdf_perforated_45',
      category: 'wall_absorber',
      name: 'Перфорированная панель МДФ + войлок / вата 45 мм',
      brand: 'Decor Acoustic / SoundBoard (РФ)',
      description: 'Декоративная перфорированная (или реечная) панель из шпонированного МДФ с тыльной закладкой минватой 40 мм.',
      dimensionsMm: { width: 600, height: 1200, depth: 45 },
      weightKg: 9.8,
      mount: 'Каркас с ватой 40 мм',
      unit: 'шт',
      packQty: 1,
      priceRub: 7200,
      isReferencePrice: true,
      alpha: { 63: 0.15, 125: 0.38, 250: 0.74, 500: 0.88, 1000: 0.82, 2000: 0.65, 4000: 0.48, 8000: 0.38 },
      renderStyle: 'perforated',
      shopUrl: '',
      searchQuery: 'перфорированная акустическая панель МДФ 1200х600 купить',
      isCustom: false
    },
    {
      id: 'wa_heradesign_35',
      category: 'wall_absorber',
      name: 'Плита Heradesign Superfine 35 мм (на каркасе с ватой)',
      brand: 'Knauf / Heradesign (РФ)',
      description: 'Фибролитовая древесноволокнистая плита на магнезитовом связующем, монтируется на обрешётку с акустической ватой.',
      dimensionsMm: { width: 600, height: 1200, depth: 35 },
      weightKg: 11.5,
      mount: 'Обрешётка 50 мм + вата',
      unit: 'шт',
      packQty: 1,
      priceRub: 4600,
      isReferencePrice: true,
      alpha: { 63: 0.10, 125: 0.28, 250: 0.62, 500: 0.86, 1000: 0.88, 2000: 0.84, 4000: 0.86, 8000: 0.85 },
      renderStyle: 'perforated',
      shopUrl: '',
      searchQuery: 'Heradesign Superfine 35 мм 1200х600 купить РФ',
      isCustom: false
    },
    {
      id: 'wa_pet_felt_24',
      category: 'wall_absorber',
      name: 'Панель из акустического PET-войлока 24 мм',
      brand: 'Acoustic Felt / SoundGuard Felt (РФ)',
      description: 'Лёгкая экологичная панель из прессованного полиэфирного волокна, подавление СЧ/ВЧ-порхающего эха.',
      dimensionsMm: { width: 600, height: 1200, depth: 24 },
      weightKg: 3.1,
      mount: 'Монтаж вплотную (скрытый крепёж)',
      unit: 'шт',
      packQty: 1,
      priceRub: 3200,
      isReferencePrice: true,
      alpha: { 63: 0.02, 125: 0.05, 250: 0.16, 500: 0.42, 1000: 0.68, 2000: 0.80, 4000: 0.84, 8000: 0.86 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'акустическая панель PET войлок 24 мм 1200х600 купить',
      isCustom: false
    },
    {
      id: 'wa_acoustic_fabric_150',
      category: 'wall_absorber',
      name: 'Панель базальт 150 мм (усиленная НЧ/SBIR, ткань)',
      brand: 'Acoustic Group / Проф. монтаж (РФ)',
      description: 'Глубокая широкополосная панель 150 мм для фронтальной SBIR-зоны и тыла с максимальным подавлением 80–250 Гц.',
      dimensionsMm: { width: 600, height: 1200, depth: 150 },
      weightKg: 12.2,
      mount: 'Усиленная Z-планка',
      unit: 'шт',
      packQty: 1,
      priceRub: 6800,
      isReferencePrice: true,
      alpha: { 63: 0.42, 125: 0.74, 250: 0.95, 500: 0.99, 1000: 0.99, 2000: 0.96, 4000: 0.93, 8000: 0.89 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'акустическая панель минвата 150 мм 1200х600 купить',
      isCustom: false
    },
    {
      id: 'wa_slats_felt_45',
      category: 'wall_absorber',
      name: 'Реечная панель Slats (дуб + акустический войлок 42 мм)',
      brand: 'WoodAcoustic / Decor Acoustic (РФ)',
      description: 'Вертикальные деревянные рейки на тёмном акустическом войлоке — поглощение СЧ и частичное рассеяние ВЧ без переглушения.',
      dimensionsMm: { width: 600, height: 1200, depth: 42 },
      weightKg: 8.8,
      mount: 'Скрытый каркас / клей + саморезы',
      unit: 'шт',
      packQty: 1,
      priceRub: 6400,
      isReferencePrice: true,
      alpha: { 63: 0.08, 125: 0.22, 250: 0.54, 500: 0.78, 1000: 0.82, 2000: 0.74, 4000: 0.62, 8000: 0.54 },
      renderStyle: 'slats',
      shopUrl: '',
      searchQuery: 'акустическая реечная панель дерево войлок 1200х600 купить',
      isCustom: false
    },
    {
      id: 'wa_foam_pyramid_70',
      category: 'wall_absorber',
      name: 'Акустический поролон «Пирамида / Клин» 70 мм',
      brand: 'Echoton / SoundOff (РФ)',
      description: 'Бюджетная рельефная панель ППУ 70 мм для подавления ВЧ и порхающего эха (ограниченная эффективность на НЧ < 250 Гц).',
      dimensionsMm: { width: 600, height: 1200, depth: 70 },
      weightKg: 1.6,
      mount: 'Аэрозольный клей / скотч',
      unit: 'шт',
      packQty: 1,
      priceRub: 1550,
      isReferencePrice: true,
      alpha: { 63: 0.03, 125: 0.09, 250: 0.28, 500: 0.58, 1000: 0.82, 2000: 0.90, 4000: 0.92, 8000: 0.90 },
      renderStyle: 'foam_pyramid',
      shopUrl: '',
      searchQuery: 'акустический поролон пирамида 70 мм 1200х600 купить',
      isCustom: false
    },
    {
      id: 'wa_foam_wave_50',
      category: 'wall_absorber',
      name: 'Акустический поролон «Волна» 50 мм',
      brand: 'Echoton / SoundOff (РФ)',
      description: 'Синусоидальный рельефный ППУ 50 мм для подавления СЧ/ВЧ-порхающего эха.',
      dimensionsMm: { width: 600, height: 1200, depth: 50 },
      weightKg: 1.3,
      mount: 'Аэрозольный клей / скотч',
      unit: 'шт',
      packQty: 1,
      priceRub: 1350,
      isReferencePrice: true,
      alpha: { 63: 0.02, 125: 0.07, 250: 0.22, 500: 0.50, 1000: 0.76, 2000: 0.86, 4000: 0.88, 8000: 0.86 },
      renderStyle: 'foam_wave',
      shopUrl: '',
      searchQuery: 'акустический поролон волна 50 мм 1200х600 купить',
      isCustom: false
    },
    {
      id: 'wa_diy_rockwool_100',
      category: 'wall_absorber',
      name: 'DIY Щит 1200×600×100 (Rockwool + сосна + ткань)',
      brand: 'DIY (Своими руками, РФ)',
      description: 'Рама из строганой доски 100×20, плита Акустик Баттс 100 мм, спанбонд и мебельная рогожка.',
      dimensionsMm: { width: 600, height: 1200, depth: 100 },
      weightKg: 7.8,
      mount: 'Навесы / Z-профиль',
      unit: 'шт',
      packQty: 1,
      priceRub: 2100,
      isReferencePrice: true,
      alpha: { 63: 0.26, 125: 0.55, 250: 0.85, 500: 0.95, 1000: 0.97, 2000: 0.95, 4000: 0.90, 8000: 0.86 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'Rockwool Акустик Баттс 100 мм купить',
      isCustom: false
    },

    // =========================================================================
    // 3. ПОТОЛОЧНЫЕ АКУСТИЧЕСКИЕ ОБЛАКА (ceiling_cloud)
    // =========================================================================
    {
      id: 'cc_ecophon_cloud_1200',
      category: 'ceiling_cloud',
      name: 'Потолочное акустическое «облако» 1200×1200×60',
      brand: 'Acoustic Cloud / Ecophon Solo (тип, РФ)',
      description: 'Подвесной потолочный остров из базальта/стекловолокна на тросах с отступом 180 мм (двусторонняя работа по высоте).',
      dimensionsMm: { width: 1200, height: 1200, depth: 60 },
      weightKg: 11.2,
      mount: 'Тросовый подвес (180 мм)',
      unit: 'шт',
      packQty: 1,
      priceRub: 12800,
      isReferencePrice: true,
      alpha: { 63: 0.32, 125: 0.62, 250: 0.92, 500: 1.02, 1000: 1.04, 2000: 0.98, 4000: 0.94, 8000: 0.90 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'потолочное акустическое облако Ecophon Solo 1200x1200 купить',
      isCustom: false
    },
    {
      id: 'cc_rockfon_eclipse_1200',
      category: 'ceiling_cloud',
      name: 'Остров Rockfon Eclipse / Ecophon Solo 1200×1200×40',
      brand: 'Rockfon / Ecophon (РФ)',
      description: 'Безрамная панель из каменной ваты высокой плотности с матовым покрытием и спиральными анкерами.',
      dimensionsMm: { width: 1200, height: 1200, depth: 40 },
      weightKg: 8.6,
      mount: 'Комплект тросовых подвесов M6',
      unit: 'шт',
      packQty: 1,
      priceRub: 14500,
      isReferencePrice: true,
      alpha: { 63: 0.24, 125: 0.52, 250: 0.84, 500: 0.98, 1000: 1.00, 2000: 0.96, 4000: 0.92, 8000: 0.88 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'Rockfon Eclipse 1200x1200 остров купить',
      isCustom: false
    },
    {
      id: 'cc_echoton_cloud_1200x600',
      category: 'ceiling_cloud',
      name: 'Компактное облако в ткани 1200×600×60 мм',
      brand: 'Echoton / Decor Acoustic (РФ)',
      description: 'Каркасный потолочный поглотитель 1200×600 мм для плотной укладки между потолочными колонками Atmos.',
      dimensionsMm: { width: 1200, height: 600, depth: 60 },
      weightKg: 6.1,
      mount: '4 троса M6 в перекрытие',
      unit: 'шт',
      packQty: 1,
      priceRub: 6400,
      isReferencePrice: true,
      alpha: { 63: 0.28, 125: 0.56, 250: 0.88, 500: 0.98, 1000: 1.00, 2000: 0.96, 4000: 0.92, 8000: 0.88 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'потолочная акустическая панель 1200х600 на тросах купить',
      isCustom: false
    },
    {
      id: 'cc_ecophon_cloud_50',
      category: 'ceiling_cloud',
      name: 'Потолочное облако стандарт 1200×1200×50 мм',
      brand: 'Acoustic Cloud / Echoton (РФ)',
      description: 'Облегчённый потолочный поглотитель 50 мм для стандартных первых отражений СЧ/ВЧ на подвесе.',
      dimensionsMm: { width: 1200, height: 1200, depth: 50 },
      weightKg: 9.2,
      mount: 'Тросовый подвес (180 мм)',
      unit: 'шт',
      packQty: 1,
      priceRub: 9600,
      isReferencePrice: true,
      alpha: { 63: 0.22, 125: 0.48, 250: 0.82, 500: 0.96, 1000: 0.98, 2000: 0.95, 4000: 0.91, 8000: 0.87 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'потолочное акустическое облако 1200х1200х50 купить',
      isCustom: false
    },
    {
      id: 'cc_ecophon_cloud_100',
      category: 'ceiling_cloud',
      name: 'Потолочное облако глубокое 1200×1200×100 мм',
      brand: 'Acoustic Group / Pro (РФ)',
      description: 'Усиленное облако 100 мм для гашения вертикальных мод и нижнего СЧ-диапазона.',
      dimensionsMm: { width: 1200, height: 1200, depth: 100 },
      weightKg: 14.5,
      mount: 'Тросовый подвес M6 (180 мм)',
      unit: 'шт',
      packQty: 1,
      priceRub: 14800,
      isReferencePrice: true,
      alpha: { 63: 0.40, 125: 0.72, 250: 0.96, 500: 1.04, 1000: 1.05, 2000: 1.00, 4000: 0.95, 8000: 0.90 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'потолочное акустическое облако 100 мм купить',
      isCustom: false
    },
    {
      id: 'cc_diy_cloud_1200',
      category: 'ceiling_cloud',
      name: 'DIY Потолочное облако 1200×1200×100 (минвата + ткань)',
      brand: 'DIY (Своими руками, РФ)',
      description: 'Лёгкая деревянная рамка под две плиты минваты 1200×600×100 мм в чёрной ткани с 4 рым-болтами.',
      dimensionsMm: { width: 1200, height: 1200, depth: 100 },
      weightKg: 12.8,
      mount: '4 тросика с талрепами в анкеры',
      unit: 'шт',
      packQty: 1,
      priceRub: 4200,
      isReferencePrice: true,
      alpha: { 63: 0.38, 125: 0.68, 250: 0.94, 500: 1.04, 1000: 1.05, 2000: 1.00, 4000: 0.95, 8000: 0.90 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'тросовый подвес анкер потолок минвата',
      isCustom: false
    },

    // =========================================================================
    // 4. АКУСТИЧЕСКИЕ ДИФФУЗОРЫ (diffuser)
    // =========================================================================
    {
      id: 'df_qrd7_wood_600',
      category: 'diffuser',
      name: 'Диффузор Шрёдера QRD-7 (массив дерева) 600×600×125',
      brand: 'Echoton / WoodAcoustic (РФ)',
      description: 'Одномерный квадратичный диффузор на 7 ячеек из массива сосны/фанеры (рабочая полоса 650–3500 Гц).',
      dimensionsMm: { width: 600, height: 600, depth: 125 },
      weightKg: 6.5,
      mount: 'Силовая рейка (тыл / стены)',
      unit: 'шт',
      packQty: 1,
      priceRub: 7800,
      isReferencePrice: true,
      alpha: { 63: 0.08, 125: 0.12, 250: 0.16, 500: 0.20, 1000: 0.18, 2000: 0.15, 4000: 0.14, 8000: 0.12 },
      renderStyle: 'qrd',
      shopUrl: '',
      searchQuery: 'диффузор Шрёдера QRD-7 600х600 купить РФ',
      isCustom: false
    },
    {
      id: 'df_echoton_pixels_600',
      category: 'diffuser',
      name: 'Пиксельный 2D-диффузор Echoton Pixels 600×600×110',
      brand: 'Echoton (РФ)',
      description: 'Двумерный пиксельный диффузор из деревянных брусков для равномерного полусферического рассеяния.',
      dimensionsMm: { width: 600, height: 600, depth: 110 },
      weightKg: 8.2,
      mount: 'Силовая планка / скрытый подвес',
      unit: 'шт',
      packQty: 1,
      priceRub: 9500,
      isReferencePrice: true,
      alpha: { 63: 0.07, 125: 0.11, 250: 0.15, 500: 0.21, 1000: 0.19, 2000: 0.16, 4000: 0.14, 8000: 0.12 },
      renderStyle: 'pixels',
      shopUrl: '',
      searchQuery: 'Echoton Pixels диффузор 600x600 купить',
      isCustom: false
    },
    {
      id: 'df_skyline_eps_600',
      category: 'diffuser',
      name: 'Диффузор Skyline 2D (XPS / полистирол) 600×600×120',
      brand: 'SoundDecor / Acoustic Foam (РФ)',
      description: 'Лёгкий 2D-диффузор Skyline под покраску, безопасный для потолочного и стенового монтажа.',
      dimensionsMm: { width: 600, height: 600, depth: 120 },
      weightKg: 1.4,
      mount: 'Монтажный клей «жидкие гвозди»',
      unit: 'шт',
      packQty: 1,
      priceRub: 3400,
      isReferencePrice: true,
      alpha: { 63: 0.04, 125: 0.07, 250: 0.12, 500: 0.16, 1000: 0.15, 2000: 0.12, 4000: 0.10, 8000: 0.09 },
      renderStyle: 'skyline',
      shopUrl: '',
      searchQuery: 'диффузор Skyline 600х600 купить РФ',
      isCustom: false
    },
    {
      id: 'df_qrd13_wood_600',
      category: 'diffuser',
      name: 'Диффузор Шрёдера QRD-13 (глубокий) 600×600×160',
      brand: 'WoodAcoustic / Pro (РФ)',
      description: 'Широкополосный 13-ячеечный 1D-диффузор Шрёдера в фанерном коробе (рабочая полоса от 450 Гц).',
      dimensionsMm: { width: 600, height: 600, depth: 160 },
      weightKg: 8.9,
      mount: 'Силовая рейка (усиленная)',
      unit: 'шт',
      packQty: 1,
      priceRub: 10900,
      isReferencePrice: true,
      alpha: { 63: 0.10, 125: 0.15, 250: 0.20, 500: 0.22, 1000: 0.19, 2000: 0.16, 4000: 0.14, 8000: 0.12 },
      renderStyle: 'qrd',
      qrdOrder: 13,
      shopUrl: '',
      searchQuery: 'диффузор Шрёдера QRD 13 600х600 купить',
      isCustom: false
    },
    {
      id: 'df_qrd7_large_1200',
      category: 'diffuser',
      name: 'Большой диффузор Шрёдера QRD-7 (1200×600×150)',
      brand: 'WoodAcoustic / Echoton Pro (РФ)',
      description: 'Полноразмерный высокий 1D-диффузор Шрёдера на 7 ячеек без средней перемычки (рабочая полоса 550–3500 Гц).',
      dimensionsMm: { width: 600, height: 1200, depth: 150 },
      weightKg: 13.5,
      mount: 'Усиленная силовая рейка (тыл / стены)',
      unit: 'шт',
      packQty: 1,
      priceRub: 14500,
      isReferencePrice: true,
      alpha: { 63: 0.09, 125: 0.14, 250: 0.18, 500: 0.22, 1000: 0.20, 2000: 0.16, 4000: 0.14, 8000: 0.12 },
      renderStyle: 'qrd',
      qrdOrder: 7,
      shopUrl: '',
      searchQuery: 'большой диффузор Шрёдера QRD-7 1200х600 купить РФ',
      isCustom: false
    },
    {
      id: 'df_qrd13_large_1200',
      category: 'diffuser',
      name: 'Большой диффузор Шрёдера QRD-13 (1200×600×160)',
      brand: 'WoodAcoustic / Pro (РФ)',
      description: 'Полноразмерный 13-ячеечный 1D-диффузор Шрёдера повышенной глубины (рабочая полоса от 420 Гц).',
      dimensionsMm: { width: 600, height: 1200, depth: 160 },
      weightKg: 16.8,
      mount: 'Усиленная силовая рейка',
      unit: 'шт',
      packQty: 1,
      priceRub: 18900,
      isReferencePrice: true,
      alpha: { 63: 0.11, 125: 0.16, 250: 0.21, 500: 0.23, 1000: 0.20, 2000: 0.17, 4000: 0.14, 8000: 0.12 },
      renderStyle: 'qrd',
      qrdOrder: 13,
      shopUrl: '',
      searchQuery: 'большой диффузор Шрёдера QRD 13 1200х600 купить РФ',
      isCustom: false
    },
    {
      id: 'df_diy_qrd7',
      category: 'diffuser',
      name: 'DIY Диффузор QRD-7 (фанера 12 мм + рейка) 600×600×125',
      brand: 'DIY (Своими руками, РФ)',
      description: 'Самостоятельный раскрой фанеры/МДФ под квадратичную последовательность глубины ячеек.',
      dimensionsMm: { width: 600, height: 600, depth: 125 },
      weightKg: 6.0,
      mount: 'Силовая рейка',
      unit: 'шт',
      packQty: 1,
      priceRub: 2400,
      isReferencePrice: true,
      alpha: { 63: 0.08, 125: 0.12, 250: 0.16, 500: 0.19, 1000: 0.17, 2000: 0.15, 4000: 0.13, 8000: 0.11 },
      renderStyle: 'qrd',
      shopUrl: '',
      searchQuery: 'фанера 12 мм распил QRD диффузор',
      isCustom: false
    },
    // =========================================================================
    // 5. БАЗОВЫЕ МАТЕРИАЛЫ ОТДЕЛКИ И ЗВУКОИЗОЛЯЦИИ (base_material, ₽/м²)
    // =========================================================================
    {
      id: 'bm_drywall_frame',
      category: 'base_material',
      surfaceRole: 'wall',
      engineKey: 'drywall',
      name: 'Облицовка ГКЛ 2 слоя + каркас + Шуманет-БМ',
      brand: 'Knauf / Acoustic Group (РФ)',
      description: 'Каркасная звукоизоляционная облицовка стен на виброподвесах с заполнением минватой 50 мм и ГКЛ 12.5+12.5 мм.',
      dimensionsMm: { width: 1000, height: 1000, depth: 85 },
      weightKg: 26.0,
      mount: 'Металлокаркас 50 мм + вибростек',
      unit: 'м²',
      packQty: 1,
      priceRub: 2850,
      rw: 46,
      isReferencePrice: true,
      alpha: { 63: 0.18, 125: 0.22, 250: 0.14, 500: 0.08, 1000: 0.05, 2000: 0.04, 4000: 0.04, 8000: 0.04 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'звукоизоляция стен каркас ГКЛ Шуманет БМ цена м2',
      isCustom: false
    },
    {
      id: 'bm_zips_iii_ultra',
      category: 'base_material',
      surfaceRole: 'wall',
      engineKey: 'drywall',
      name: 'Звукоизоляция ЗИПС-III-Ультра + финиш Саундлайн',
      brand: 'Acoustic Group (РФ)',
      description: 'Бескаркасная сэндвич-система 55 мм с виброузлами и листами ГКЛ/ГВЛ для повышенной защиты от соседей (Rw ~ 56 дБ).',
      dimensionsMm: { width: 1000, height: 1000, depth: 55 },
      weightKg: 31.0,
      mount: 'Виброузлы в стену + финиш ГКЛ',
      unit: 'м²',
      packQty: 1,
      priceRub: 5900,
      rw: 56,
      isReferencePrice: true,
      alpha: { 63: 0.15, 125: 0.18, 250: 0.12, 500: 0.07, 1000: 0.05, 2000: 0.04, 4000: 0.04, 8000: 0.04 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'ЗИПС III Ультра панель купить цена м2',
      isCustom: false
    },
    {
      id: 'bm_brick_plaster',
      category: 'base_material',
      surfaceRole: 'wall',
      engineKey: 'brick',
      name: 'Кирпич / Газоблок со штукатуркой и окраской',
      brand: 'Базовая стройка (РФ)',
      description: 'Капитальная кладка с цементно-гипсовой штукатуркой и матовой моющейся краской.',
      dimensionsMm: { width: 1000, height: 1000, depth: 150 },
      weightKg: 32.0,
      mount: 'Штукатурка + матовая покраска',
      unit: 'м²',
      packQty: 1,
      priceRub: 1200,
      rw: 50,
      isReferencePrice: true,
      alpha: { 63: 0.02, 125: 0.03, 250: 0.03, 500: 0.04, 1000: 0.05, 2000: 0.06, 4000: 0.07, 8000: 0.07 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'штукатурка покраска стен цена м2 РФ',
      isCustom: false
    },
    {
      id: 'bm_concrete_paint',
      category: 'base_material',
      surfaceRole: 'wall',
      engineKey: 'concrete',
      name: 'Монолитный бетон / Штукатурка (под покраску)',
      brand: 'Базовая стройка (РФ)',
      description: 'Жёсткие бетонные стены с высокой звукоизоляцией, но минимальным естественным поглощением.',
      dimensionsMm: { width: 1000, height: 1000, depth: 200 },
      weightKg: 45.0,
      mount: 'Шпатлёвка + матовая краска',
      unit: 'м²',
      packQty: 1,
      priceRub: 950,
      rw: 54,
      isReferencePrice: true,
      alpha: { 63: 0.01, 125: 0.01, 250: 0.02, 500: 0.02, 1000: 0.03, 2000: 0.04, 4000: 0.05, 8000: 0.05 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'покраска бетонных стен цена м2',
      isCustom: false
    },
    {
      id: 'bm_glass_wall',
      category: 'base_material',
      surfaceRole: 'wall',
      engineKey: 'glass',
      name: 'Панорамное остекление (2-кам. стеклопакет)',
      brand: 'Базовая стройка (РФ)',
      description: 'Светопрозрачная стена/витраж: слабое НЧ-демпфирование и сильные ВЧ-отражения без плотных штор.',
      dimensionsMm: { width: 1000, height: 1000, depth: 40 },
      weightKg: 30.0,
      mount: 'Витражный алюминиевый профиль',
      unit: 'м²',
      packQty: 1,
      priceRub: 9800,
      rw: 34,
      isReferencePrice: true,
      alpha: { 63: 0.18, 125: 0.12, 250: 0.08, 500: 0.05, 1000: 0.04, 2000: 0.03, 4000: 0.02, 8000: 0.02 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'панорамный стеклопакет цена м2',
      isCustom: false
    },
    {
      id: 'bm_carpet_cinema',
      category: 'base_material',
      surfaceRole: 'floor',
      engineKey: 'carpet',
      name: 'Ковролин кинотеатральный (ворс 10 мм + подложка)',
      brand: 'Balsan / Desso / AW (РФ)',
      description: 'Тёмный матовый ковролин класса 33 на войлочной подложке: гасит отражения от пола и блики экрана.',
      dimensionsMm: { width: 1000, height: 1000, depth: 14 },
      weightKg: 2.6,
      mount: 'Укладка на фиксатор / подложку',
      unit: 'м²',
      packQty: 1,
      priceRub: 2400,
      rw: 0,
      isReferencePrice: true,
      alpha: { 63: 0.03, 125: 0.05, 250: 0.10, 500: 0.22, 1000: 0.36, 2000: 0.50, 4000: 0.60, 8000: 0.65 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'ковролин кинотеатральный тёмный купить м2',
      isCustom: false
    },
    {
      id: 'bm_hardwood_floor',
      category: 'base_material',
      surfaceRole: 'floor',
      engineKey: 'hardwood',
      name: 'Паркетная доска / Ламинат + подложка Акуфлекс',
      brand: 'Tarkett / Acoustic Group (РФ)',
      description: 'Твёрдое напольное покрытие на упругой звукоизоляционной подложке (требует ковра перед креслами).',
      dimensionsMm: { width: 1000, height: 1000, depth: 18 },
      weightKg: 9.5,
      mount: 'Плавающая укладка на подложку',
      unit: 'м²',
      packQty: 1,
      priceRub: 3100,
      rw: 0,
      isReferencePrice: true,
      alpha: { 63: 0.02, 125: 0.04, 250: 0.04, 500: 0.05, 1000: 0.06, 2000: 0.06, 4000: 0.07, 8000: 0.07 },
      renderStyle: 'fabric',
      shopUrl: '',
      searchQuery: 'паркетная доска Акуфлекс цена м2',
      isCustom: false
    },
    {
      id: 'bm_ceiling_gypsum',
      category: 'base_material',
      surfaceRole: 'ceiling',
      engineKey: 'gypsum',
      name: 'Потолок ГКЛ каркасный (матовая окраска)',
      brand: 'Knauf (РФ)',
      description: 'Подшивной потолок из ГКЛ с матовой антибликовой окраской и закладными под потолочные АС Atmos и облака.',
      dimensionsMm: { width: 1000, height: 1000, depth: 70 },
      weightKg: 14.0,
      mount: 'Виброподвесы + металлокаркас',
      unit: 'м²',
      packQty: 1,
      priceRub: 2200,
      rw: 0,
      isReferencePrice: true,
      alpha: { 63: 0.02, 125: 0.04, 250: 0.04, 500: 0.04, 1000: 0.05, 2000: 0.05, 4000: 0.06, 8000: 0.06 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'подвесной потолок ГКЛ под ключ цена м2',
      isCustom: false
    },
    {
      id: 'bm_ceiling_acoustic_stretch',
      category: 'base_material',
      surfaceRole: 'ceiling',
      engineKey: 'stretch',
      name: 'Акустический натяжной потолок Clipso + вата 50 мм',
      brand: 'Clipso / Cerutti (РФ)',
      description: 'Микроперфорированное тканевое полотно с закладной минватой 50 мм в запотолочном пространстве.',
      dimensionsMm: { width: 1000, height: 1000, depth: 60 },
      weightKg: 3.5,
      mount: 'Багет + закладные под Atmos',
      unit: 'м²',
      packQty: 1,
      priceRub: 4800,
      rw: 0,
      isReferencePrice: true,
      alpha: { 63: 0.14, 125: 0.28, 250: 0.48, 500: 0.62, 1000: 0.68, 2000: 0.64, 4000: 0.58, 8000: 0.52 },
      renderStyle: 'cloud',
      shopUrl: '',
      searchQuery: 'акустический натяжной потолок Clipso цена м2',
      isCustom: false
    }
  ];

  // ===========================================================================
  // ХРАНИЛИЩЕ ПОЛЬЗОВАТЕЛЬСКИХ ПРАВОК И DIY-МОДЕЛЕЙ
  // ===========================================================================
  function readStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { overrides: {}, customModels: [] };
      const parsed = JSON.parse(raw);
      return {
        overrides: (parsed && typeof parsed.overrides === 'object' && parsed.overrides) ? parsed.overrides : {},
        customModels: Array.isArray(parsed?.customModels) ? parsed.customModels : []
      };
    } catch (e) {
      return { overrides: {}, customModels: [] };
    }
  }

  function writeStore(store) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch (e) {
      return false;
    }
  }

  function cloneModel(m) {
    return JSON.parse(JSON.stringify(m));
  }

  function normalizeAlphaObj(alpha) {
    const out = {};
    if (Array.isArray(alpha)) {
      OCTAVE_BANDS.forEach((f, idx) => {
        const v = Number(alpha[idx]);
        out[f] = Number.isFinite(v) ? Math.max(0, Math.min(1.05, Number(v.toFixed(2)))) : 0.2;
      });
      return out;
    }
    OCTAVE_BANDS.forEach(f => {
      const v = Number(alpha?.[f] ?? alpha?.[String(f)]);
      out[f] = Number.isFinite(v) ? Math.max(0, Math.min(1.05, Number(v.toFixed(2)))) : 0.2;
    });
    return out;
  }

  function alphaToArray(alpha) {
    const norm = normalizeAlphaObj(alpha);
    return OCTAVE_BANDS.map(f => norm[f]);
  }

  function computeNrc(alpha) {
    const a = normalizeAlphaObj(alpha);
    const avg = (a[250] + a[500] + a[1000] + a[2000]) / 4;
    return Number((Math.round(avg * 20) / 20).toFixed(2));
  }

  function sanitizeModel(raw, fallback = {}) {
    const dims = raw.dimensionsMm || fallback.dimensionsMm || { width: 600, height: 1200, depth: 50 };
    const unit = ['шт', 'м²', 'уп.'].includes(raw.unit) ? raw.unit : (fallback.unit || 'шт');
    const priceNum = Number(raw.priceRub);
    return {
      id: String(raw.id || fallback.id || `custom_${Date.now()}`),
      category: CATEGORIES[raw.category] ? raw.category : (fallback.category || 'wall_absorber'),
      surfaceRole: raw.surfaceRole || fallback.surfaceRole || undefined,
      engineKey: raw.engineKey || fallback.engineKey || undefined,
      name: String(raw.name || fallback.name || 'Пользовательская модель').trim().slice(0, 90),
      brand: String(raw.brand || fallback.brand || 'DIY / Своя модель').trim().slice(0, 60),
      description: String(raw.description || fallback.description || '').trim().slice(0, 260),
      dimensionsMm: {
        width: Math.max(100, Math.min(5000, Math.round(Number(dims.width) || 600))),
        height: Math.max(100, Math.min(5000, Math.round(Number(dims.height) || 1200))),
        depth: Math.max(5, Math.min(1000, Math.round(Number(dims.depth) || 50)))
      },
      airGapMm: Math.max(0, Math.min(300, Math.round(Number(raw.airGapMm ?? fallback.airGapMm ?? 0)))),
      weightKg: Math.max(0.1, Math.min(200, Number(raw.weightKg ?? fallback.weightKg ?? 5.0))),
      mount: String(raw.mount || fallback.mount || 'Стандартный крепёж').trim().slice(0, 70),
      unit,
      packQty: unit === 'уп.' ? Math.max(1, Math.round(Number(raw.packQty ?? fallback.packQty ?? 1))) : 1,
      priceRub: Number.isFinite(priceNum) && priceNum >= 0 ? Math.round(priceNum) : (fallback.priceRub ?? 0),
      rw: Number.isFinite(Number(raw.rw ?? fallback.rw)) ? Number(raw.rw ?? fallback.rw) : undefined,
      isReferencePrice: typeof raw.isReferencePrice === 'boolean' ? raw.isReferencePrice : Boolean(fallback.isReferencePrice ?? true),
      alpha: normalizeAlphaObj(raw.alpha || fallback.alpha),
      renderStyle: ['fabric', 'perforated', 'slats', 'foam_pyramid', 'foam_wave', 'qrd', 'pixels', 'skyline', 'trap', 'trap_slats', 'cloud'].includes(raw.renderStyle)
        ? raw.renderStyle
        : (fallback.renderStyle || 'fabric'),
      qrdOrder: Number.isFinite(Number(raw.qrdOrder ?? fallback.qrdOrder)) ? Number(raw.qrdOrder ?? fallback.qrdOrder) : undefined,
      shopUrl: String(raw.shopUrl ?? fallback.shopUrl ?? '').trim().slice(0, 300),
      searchQuery: String(raw.searchQuery || fallback.searchQuery || '').trim().slice(0, 140),
      isCustom: typeof raw.isCustom === 'boolean' ? raw.isCustom : Boolean(fallback.isCustom)
    };
  }

  function getAllModels() {
    const store = readStore();
    const builtIns = DEFAULT_MODELS.map(base => {
      const ov = store.overrides[base.id];
      if (!ov) return cloneModel(base);
      const merged = sanitizeModel({ ...base, ...ov, id: base.id, category: base.category, isCustom: false }, base);
      merged.isEdited = true;
      return merged;
    });
    const customs = store.customModels.map(cm => sanitizeModel({ ...cm, isCustom: true }, cm));
    return [...builtIns, ...customs];
  }

  function getModelsByCategory(category, surfaceRole = null) {
    return getAllModels().filter(m => {
      if (category && category !== 'all' && m.category !== category) return false;
      if (surfaceRole && m.surfaceRole !== surfaceRole) return false;
      return true;
    });
  }

  function getModelById(id) {
    if (!id) return null;
    return getAllModels().find(m => m.id === id) || null;
  }

  function saveModelOverride(id, patch) {
    const store = readStore();
    const baseIdx = DEFAULT_MODELS.findIndex(m => m.id === id);
    if (baseIdx !== -1) {
      const base = DEFAULT_MODELS[baseIdx];
      const prev = store.overrides[id] || {};
      const next = sanitizeModel({ ...base, ...prev, ...patch, id: base.id, category: base.category, isCustom: false }, base);
      if (patch.priceRub !== undefined && Number(patch.priceRub) !== base.priceRub) {
        next.isReferencePrice = false;
      }
      store.overrides[id] = next;
      writeStore(store);
      return getModelById(id);
    }

    const customIdx = store.customModels.findIndex(m => m.id === id);
    if (customIdx !== -1) {
      const prev = store.customModels[customIdx];
      const next = sanitizeModel({ ...prev, ...patch, id: prev.id, isCustom: true, isReferencePrice: false }, prev);
      store.customModels[customIdx] = next;
      writeStore(store);
      return cloneModel(next);
    }
    return null;
  }

  function resetModelOverride(id) {
    const store = readStore();
    if (store.overrides[id]) {
      delete store.overrides[id];
      writeStore(store);
    }
    return getModelById(id);
  }

  function addCustomModel(modelData) {
    const store = readStore();
    const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const model = sanitizeModel({
      ...modelData,
      id,
      isCustom: true,
      isReferencePrice: false,
      searchQuery: modelData.searchQuery || `${modelData.name || 'акустическая панель'} купить`
    });
    store.customModels.push(model);
    writeStore(store);
    return cloneModel(model);
  }

  function deleteCustomModel(id) {
    const store = readStore();
    const prevLen = store.customModels.length;
    store.customModels = store.customModels.filter(m => m.id !== id);
    if (store.customModels.length !== prevLen) {
      writeStore(store);
      return true;
    }
    return false;
  }

  function buildSearchUrl(model, engine = 'google') {
    const dims = model?.dimensionsMm || { width: 600, height: 1200, depth: 50 };
    const query = (model?.searchQuery || `${model?.name || 'акустическая панель'} ${dims.height}x${dims.width} купить`).trim();
    const enc = encodeURIComponent(query);
    if (engine === 'ozon') return `https://www.ozon.ru/search/?text=${enc}`;
    return `https://www.google.com/search?q=${enc}`;
  }

  function formatRub(val) {
    const num = Math.round(Number(val) || 0);
    return `${num.toLocaleString('ru-RU')} ₽`;
  }

  function formatDimsMm(model) {
    const d = model?.dimensionsMm || { width: 600, height: 1200, depth: 50 };
    return `${d.height} × ${d.width} × ${d.depth} мм`;
  }

  function getModelAreaSqm(model) {
    const d = model?.dimensionsMm || { width: 600, height: 1200, depth: 50 };
    const w = (Number(d.width) || 600) / 1000;
    const h = (Number(d.height) || 1200) / 1000;
    if (model?.category === 'corner_trap') {
      return Number((2 * (w * h) * 0.78).toFixed(3));
    }
    return Number((w * h).toFixed(3));
  }

  function computeLinePricing(model, qty, areaSqm, areaRatio = 1) {
    const basePrice = Math.max(0, Number(model?.priceRub) || 0);
    if (model?.unit === 'м²') {
      const unitPrice = Math.round(basePrice);
      const totalRub = Math.round(areaSqm * unitPrice);
      return {
        unitLabel: 'м²',
        displayQty: Number(areaSqm.toFixed(2)),
        unitPriceRub: unitPrice,
        totalRub
      };
    }
    if (model?.unit === 'уп.') {
      const packQty = Math.max(1, Number(model.packQty) || 1);
      const packs = Math.ceil(qty / packQty);
      const scaledPackPrice = Math.round(basePrice * areaRatio);
      return {
        unitLabel: `уп. (по ${packQty} шт.)`,
        displayQty: packs,
        unitPriceRub: scaledPackPrice,
        totalRub: Math.round(packs * scaledPackPrice)
      };
    }
    const unitPrice = Math.round(basePrice * areaRatio);
    return {
      unitLabel: 'шт.',
      displayQty: qty,
      unitPriceRub: unitPrice,
      totalRub: Math.round(qty * unitPrice)
    };
  }

  function resolveSelections(rawSel = {}) {
    const resolved = {};
    Object.keys(DEFAULT_SELECTED_MODELS).forEach(key => {
      const candId = rawSel[key];
      const model = candId ? getModelById(candId) : null;
      resolved[key] = model ? model.id : DEFAULT_SELECTED_MODELS[key];
    });
    return resolved;
  }

  // ===========================================================================
  // РАСЧЁТ ПОЛНОЙ СМЕТЫ ПРОЕКТА (BOM + БАЗОВАЯ ОТДЕЛКА)
  // ===========================================================================
  function calculateProjectEstimate(sim, cfg) {
    const selections = resolveSelections(cfg?.catalogSelections || {});
    const includeBase = cfg?.includeBaseInEstimate !== false;
    const panels3D = sim?.panels3D || [];

    const wallModel = getModelById(selections.wall_absorber) || getModelById(DEFAULT_SELECTED_MODELS.wall_absorber);
    const cloudModel = getModelById(selections.ceiling_cloud) || getModelById(DEFAULT_SELECTED_MODELS.ceiling_cloud);
    const trapModel = getModelById(selections.corner_trap) || getModelById(DEFAULT_SELECTED_MODELS.corner_trap);
    const diffModel = getModelById(selections.diffuser) || getModelById(DEFAULT_SELECTED_MODELS.diffuser);
    const lateDiffModel = (cfg?.allowedPanelSizes?.diffuserPixels !== false)
      ? (getModelById('df_echoton_pixels_600') || diffModel)
      : diffModel;

    const baseWallModel = getModelById(selections.base_wall) || getModelById(DEFAULT_SELECTED_MODELS.base_wall);
    const baseFloorModel = getModelById(selections.base_floor) || getModelById(DEFAULT_SELECTED_MODELS.base_floor);
    const baseCeilingModel = getModelById(selections.base_ceiling) || getModelById(DEFAULT_SELECTED_MODELS.base_ceiling);

    const acousticRows = [];
    const usedModelsSet = new Set();
    const groupsMap = new Map();

    const zoneShortMap = {
      sbir: 'SBIR (фронт/за АС)',
      rear_abs: 'Тыл (поглощение)',
      reflection: '1-е отражения',
      fill: 'Добор RT60',
      cloud: 'Потолок над MLP/LCR',
      trap: 'Углы зала (LFE)',
      rear_qrd: 'Тыльная стена (QRD)',
      late_diff: 'Поздние отражения',
      manual: 'Точечно по лучам (ручн.)'
    };

    panels3D.forEach(p => {
      let model = p.modelId ? getModelById(p.modelId) : null;
      if (!model) {
        if (p.kind === 'cloud') model = cloudModel;
        else if (p.kind === 'basstrap') model = trapModel;
        else if (p.kind === 'diffuser') model = p.lateRole ? lateDiffModel : diffModel;
        else model = wallModel;
      }
      if (!model) return;
      usedModelsSet.add(model);

      let variant = 'std';
      if (p.kind === 'wall') {
        variant = (p.w > 0.9 && p.h < 0.9) ? 'horiz' : ((p.w < 0.9 && p.h < 0.9) ? 'mini' : 'std');
      } else if (p.kind === 'cloud') {
        const a = p.w * p.h;
        variant = a >= 1.2 ? 'full' : (a >= 0.6 ? 'compact' : 'mini');
      } else if (p.kind === 'basstrap') {
        variant = p.h < 0.9 ? 'mini' : 'full';
      } else if (p.kind === 'diffuser') {
        variant = p.lateRole ? 'late' : 'rear';
      }

      const depthMm = Math.round(p.thicknessMm || model.dimensionsMm.depth || 50);
      const groupKey = `${model.id}::${p.kind}::${variant}::${depthMm}`;
      if (!groupsMap.has(groupKey)) {
        groupsMap.set(groupKey, {
          model,
          kind: p.kind,
          variant,
          depthMm,
          qty: 0,
          area: 0,
          weight: 0,
          zones: new Set(),
          hasOverride: false
        });
      }

      const g = groupsMap.get(groupKey);
      const mArea = Math.max(0.1, getModelAreaSqm(model));
      let itemArea = p.w * p.h;
      let itemWeight = itemArea * (model.weightKg / mArea);
      if (p.kind === 'basstrap') {
        const baseH = Math.max(0.4, (model.dimensionsMm.height || 1200) / 1000);
        itemArea = mArea * (p.h / baseH);
        itemWeight = model.weightKg * (p.h / baseH);
      }

      g.qty += 1;
      g.area += itemArea;
      g.weight += itemWeight;
      if (p.isOverridden) g.hasOverride = true;
      const zLbl = zoneShortMap[p.zoneRole] || p.zoneLabel || 'Акустика зала';
      g.zones.add(zLbl);
    });

    const kindOrder = { wall: 1, cloud: 2, basstrap: 3, diffuser: 4 };
    const sortedGroups = Array.from(groupsMap.values()).sort(
      (a, b) => (kindOrder[a.kind] || 9) - (kindOrder[b.kind] || 9) || b.depthMm - a.depthMm
    );

    sortedGroups.forEach(g => {
      const m = g.model;
      const mArea = Math.max(0.1, getModelAreaSqm(m));
      let displayName = m.name;
      let dimsTxt = formatDimsMm(m);
      let areaRatio = 1.0;

      if (g.kind === 'wall') {
        if (g.variant === 'horiz') {
          displayName = `${m.name} (горизонт.)`;
          dimsTxt = `1200 × 600 × ${g.depthMm} мм (гориз.)`;
          areaRatio = Math.max(0.4, Math.min(1.5, (g.area / g.qty) / mArea));
        } else if (g.variant === 'mini') {
          displayName = `${m.name.split(' ')[0]} мини-модуль 600×600`;
          dimsTxt = `600 × 600 × ${g.depthMm} мм`;
          areaRatio = Math.max(0.35, Math.min(1.2, (g.area / g.qty) / mArea));
        } else if (g.depthMm !== m.dimensionsMm.depth) {
          dimsTxt = `${m.dimensionsMm.height} × ${m.dimensionsMm.width} × ${g.depthMm} мм`;
        }
      } else if (g.kind === 'cloud') {
        const avgArea = g.area / Math.max(1, g.qty);
        if (g.variant === 'compact') {
          if (mArea > 1.0) displayName = `${m.name} (компактное)`;
          dimsTxt = `1200 × 600 × ${g.depthMm} мм`;
          areaRatio = Math.max(0.45, Math.min(1.2, avgArea / mArea));
        } else if (g.variant === 'mini') {
          if (mArea > 0.5) displayName = `${m.name} (мини)`;
          dimsTxt = `600 × 600 × ${g.depthMm} мм`;
          areaRatio = Math.max(0.35, Math.min(1.0, avgArea / mArea));
        }
      } else if (g.kind === 'basstrap' && g.variant === 'mini') {
        displayName = `${m.name} (половинка)`;
        dimsTxt = `600 × ${m.dimensionsMm.width} × ${m.dimensionsMm.depth} мм`;
        areaRatio = 0.58;
      } else if (g.kind === 'diffuser' && g.variant === 'late') {
        displayName = `${m.name} (поздние отражения)`;
      }

      if (g.hasOverride) displayName += ' [ручн.]';

      const pricing = computeLinePricing(m, g.qty, g.area, areaRatio);
      acousticRows.push({
        section: 'acoustic',
        model: m,
        name: displayName,
        brand: m.brand,
        zone: Array.from(g.zones).join(', '),
        dims: dimsTxt,
        qty: g.qty,
        area: g.area,
        weight: g.weight,
        mount: m.mount || 'Стандартный крепёж',
        ...pricing
      });
    });

    // (старая группировка стеновых панелей удалена)

    // (старая группировка поздних диффузоров удалена)

    // (старая группировка потолочных облаков удалена)

    // (старая группировка бас-ловушек удалена)

    // (старая группировка тыловых диффузоров удалена)

    const baseRows = [];
    if (includeBase && sim) {
      const wallsNetArea = Math.max(0, Number(sim.S_wallsNet ?? (sim.S_walls - (sim.S_openings || 0))) || 0);
      const floorArea = Math.max(0, Number(sim.S_floor ?? ((cfg?.L || 6.8) * (cfg?.W || 4.8))) || 0);
      const ceilArea = Math.max(0, Number(sim.S_ceil ?? floorArea) || 0);

      [
        { model: baseWallModel, area: wallsNetArea, zone: 'Стены зала (за вычетом проёмов)' },
        { model: baseFloorModel, area: floorArea, zone: 'Пол кинозала' },
        { model: baseCeilingModel, area: ceilArea, zone: 'Потолок зала' }
      ].forEach(item => {
        if (!item.model || item.area <= 0) return;
        const unitPriceRub = Math.max(0, Math.round(Number(item.model.priceRub) || 0));
        const totalRub = Math.round(item.area * unitPriceRub);
        baseRows.push({
          section: 'base',
          model: item.model,
          name: item.model.name,
          brand: item.model.brand,
          zone: item.zone,
          dims: `толщ. ${item.model.dimensionsMm?.depth || 50} мм`,
          qty: Number(item.area.toFixed(1)),
          displayQty: Number(item.area.toFixed(1)),
          unitLabel: 'м²',
          area: item.area,
          weight: item.area * (Number(item.model.weightKg) || 10),
          mount: item.model.mount,
          unitPriceRub,
          totalRub
        });
      });
    }

    const acousticSubtotalRub = acousticRows.reduce((s, r) => s + r.totalRub, 0);
    const baseSubtotalRub = baseRows.reduce((s, r) => s + r.totalRub, 0);
    const totalRub = acousticSubtotalRub + baseSubtotalRub;
    const floorAreaSqm = Math.max(1, Number(sim?.S_floor ?? ((cfg?.L || 6.8) * (cfg?.W || 4.8))) || 1);
    const costPerSqmRub = Math.round(totalRub / floorAreaSqm);

    const usedModels = [...Array.from(usedModelsSet), ...(includeBase ? [baseWallModel, baseFloorModel, baseCeilingModel] : [])].filter(Boolean);
    const hasCustomPrices = usedModels.some(m => !m.isReferencePrice || m.isCustom || m.isEdited);
    const hasReferencePrices = usedModels.some(m => m.isReferencePrice);

    return {
      selections,
      includeBase,
      acousticRows,
      baseRows,
      acousticSubtotalRub,
      baseSubtotalRub,
      totalRub,
      costPerSqmRub,
      hasCustomPrices,
      hasReferencePrices
    };
  }

  return {
    OCTAVE_BANDS,
    CATEGORIES,
    DEFAULT_SELECTED_MODELS,
    WALL_TYPE_TO_MODEL,
    WALL_BASE_TO_MODEL,
    FLOOR_BASE_TO_MODEL,
    DEFAULT_MODELS,
    getAllModels,
    getModelsByCategory,
    getModelById,
    saveModelOverride,
    resetModelOverride,
    addCustomModel,
    deleteCustomModel,
    alphaToArray,
    normalizeAlphaObj,
    computeNrc,
    buildSearchUrl,
    formatRub,
    formatDimsMm,
    getModelAreaSqm,
    resolveSelections,
    calculateProjectEstimate
  };
})();

if (typeof window !== 'undefined') {
  window.AcousticCatalog = AcousticCatalog;
}