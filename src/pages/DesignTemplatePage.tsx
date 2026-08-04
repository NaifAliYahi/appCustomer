import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import { CustomerPicker } from '../components/CustomerPicker';
import { Button, PageHeader } from '../components/ui';
import { useNetCardDesigner } from '../hooks/useNetCardDesigner';
import { loadAllTemplateThumbs, loadTemplateImage, preloadTemplates } from '../lib/netcard/templates';
import {
  addCustomTemplate,
  addCustomTemplateFromDataUrl,
  loadCustomTemplates,
  readFileAsDataUrl,
  removeCustomTemplate,
  validateTemplateFile,
} from '../lib/netcard/custom-templates';
import {
  BUILTIN_TEMPLATES,
  FONT_OPTIONS,
  TEMPLATE_LABELS,
  TYPE_COLORS,
  TYPE_LABELS,
} from '../lib/netcard/constants';
import type { Customer } from '../types';
import { downloadNetcardExcelTemplate, parseNetcardExcel } from '../lib/netcard/excel';
import type { CustomTemplate, LayerType, NetworkFields, TemplatePreview, TemplateThumb } from '../lib/netcard/types';
import { buildCardShareMessage, isValidWhatsAppPhone, shareCardViaWhatsApp } from '../lib/share';
import './design-template.css';

type Tab = 'templates' | 'design';

type DesignTemplatePageProps = {
  /** وضع الزائر — بدون اختيار عميل من قاعدة البيانات */
  guestMode?: boolean;
};

export function DesignTemplatePage({ guestMode = false }: DesignTemplatePageProps) {
  const { data } = useApp();
  const [tab, setTab] = useState<Tab>('templates');
  const [thumbs, setThumbs] = useState<TemplateThumb[]>([]);
  const [thumbsLoading, setThumbsLoading] = useState(true);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [fields, setFields] = useState({ name: '', code: '', phone: '' });
  const [excelRows, setExcelRows] = useState<NetworkFields[]>([]);
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>([]);
  const [preview, setPreview] = useState<TemplatePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [uploadingCustom, setUploadingCustom] = useState(false);
  const [sharing, setSharing] = useState(false);

  const designer = useNetCardDesigner(fields);

  const refreshCustomTemplates = () => {
    loadCustomTemplates().then(setCustomTemplates);
  };

  useEffect(() => {
    preloadTemplates();
    loadAllTemplateThumbs()
      .then(setThumbs)
      .finally(() => setThumbsLoading(false));
    refreshCustomTemplates();
  }, []);

  useEffect(() => {
    if (selectedCustomer) {
      setFields({
        name: selectedCustomer.networkName,
        code: selectedCustomer.code,
        phone: selectedCustomer.phone,
      });
    }
  }, [selectedCustomer]);

  const thumbMap = useMemo(() => new Map(thumbs.map((t) => [t.name, t.thumb])), [thumbs]);

  const pickTemplate = async (name: string, srcOverride?: string) => {
    if (designer.templateId && designer.templateId !== name && designer.layers.length > 0) {
      const ok = window.confirm(
        `التصميم الحالي (${designer.templateId}) محفوظ تلقائياً.\n\nهل تريد التبديل إلى ${name}؟`
      );
      if (!ok) return;
    }
    setPreview(null);
    setTab('design');
    await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
    if (srcOverride) {
      await designer.loadBackgroundFromSrc(name, srcOverride);
    } else {
      await designer.loadBackground(name);
    }
  };

  const openBuiltInPreview = async (name: string) => {
    setPreviewLoading(true);
    try {
      const src = thumbMap.get(name) || (await loadTemplateImage(name));
      setPreview({ id: name, label: name, src });
    } catch {
      alert('تعذر تحميل معاينة القالب');
    } finally {
      setPreviewLoading(false);
    }
  };

  const openCustomPreview = (tpl: CustomTemplate) => {
    setPreview({ id: tpl.id, label: tpl.label, src: tpl.base64, isCustom: true });
  };

  const usePreviewTemplate = async () => {
    if (!preview) return;
    if (preview.id.startsWith('preview-')) {
      setUploadingCustom(true);
      try {
        const entry = await addCustomTemplateFromDataUrl(preview.label, preview.src);
        refreshCustomTemplates();
        await pickTemplate(entry.id, entry.base64);
      } catch (e) {
        alert(e instanceof Error ? e.message : 'تعذر حفظ القالب');
      } finally {
        setUploadingCustom(false);
      }
      return;
    }
    await pickTemplate(preview.id, preview.isCustom ? preview.src : undefined);
  };

  const handleExternalUpload = async (file: File, previewOnly = false) => {
    const err = validateTemplateFile(file);
    if (err) {
      alert(err);
      return;
    }
    if (previewOnly) {
      const src = await readFileAsDataUrl(file);
      const label = file.name.replace(/\.[^.]+$/, '') || 'قالب خارجي';
      setPreview({ id: `preview-${Date.now()}`, label, src, isCustom: true });
      return;
    }
    setUploadingCustom(true);
    try {
      const entry = await addCustomTemplate(file);
      refreshCustomTemplates();
      setPreview({ id: entry.id, label: entry.label, src: entry.base64, isCustom: true });
    } catch (e) {
      alert(e instanceof Error ? e.message : 'تعذر رفع القالب');
    } finally {
      setUploadingCustom(false);
    }
  };

  const deleteCustom = async (id: string) => {
    if (!window.confirm('حذف هذا القالب المخصص؟')) return;
    await removeCustomTemplate(id);
    refreshCustomTemplates();
    if (preview?.id === id) setPreview(null);
  };

  const goToTemplates = () => setTab('templates');

  const formatSavedTime = (ts: number | null) => {
    if (!ts) return '';
    return new Date(ts).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' });
  };

  const setField = (key: 'name' | 'code' | 'phone', value: string) => {
    setFields((f) => ({ ...f, [key]: value }));
  };

  const handleWhatsAppShare = async (rowOverride?: NetworkFields) => {
    const phone = rowOverride?.phone ?? fields.phone;
    if (!isValidWhatsAppPhone(phone)) {
      alert('أدخل رقم هاتف صحيح (مثل 0551234567) لمشاركة البطاقة عبر واتساب');
      return;
    }
    const result = designer.getExportBlob(rowOverride);
    if (!result) {
      alert('أضف طبقات على القالب أولاً');
      return;
    }
    setSharing(true);
    try {
      const msg = buildCardShareMessage(result.row.name, result.row.code);
      const mode = await shareCardViaWhatsApp(phone, msg, result.blob, result.filename);
      if (mode === 'whatsapp') {
        alert('تم تنزيل الصورة — أرفقها في واتساب من زر 📎');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        alert(e instanceof Error ? e.message : 'تعذرت المشاركة');
      }
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className={`netcard-app mx-auto max-w-[1400px] ${guestMode ? 'netcard-guest' : ''}`}>
      {!guestMode && (
        <PageHeader
          title="قالب التصميم"
          subtitle="اختر قالباً → ضع البيانات → صدّر صورة PNG"
        />
      )}

      {guestMode && (
        <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50/80 px-4 py-3 text-sm text-brand-900">
          <strong>①</strong> اختر قالباً أو ارفع تصميمك → <strong>②</strong> أدخل اسم الشبكة والكود والهاتف →{' '}
          <strong>③</strong> صدّر الصورة أو شاركها عبر واتساب
        </div>
      )}

      <div className="netcard-shell">
        {!guestMode && (
          <header className="netcard-header">
            <h2>🎨 مصمم بطاقات الشبكات — محفظة جيب</h2>
            <p className="netcard-tagline">صمّم بطاقة احترافية لعملائك في دقائق</p>
          </header>
        )}
        {guestMode && (
          <header className="netcard-header netcard-header-guest">
            <h2>🎨 صمّم بطاقة شبكتك</h2>
            <p className="netcard-tagline">اختر قالب محفظة جيب وخصّص بياناتك</p>
          </header>
        )}

        <div className="netcard-tabs">
          <button
            type="button"
            className={`netcard-tab ${tab === 'templates' ? 'active' : ''}`}
            onClick={() => setTab('templates')}
          >
            القوالب المتاحة
          </button>
          <button
            type="button"
            className={`netcard-tab ${tab === 'design' ? 'active' : ''}`}
            onClick={() => (designer.bgLoaded ? setTab('design') : alert('اختر قالباً أولاً'))}
          >
            منطقة التصميم
          </button>
        </div>

        {tab === 'templates' && (
          <div className="netcard-panel active">
            <div className="netcard-section">
              <p className="netcard-section-title">① اختر قالباً للبدء</p>
              <div className="netcard-btn-row" style={{ marginBottom: 12 }}>
                <label className="netcard-file-btn">
                  📁 رفع قالب خارجي (PNG/JPG)
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={uploadingCustom}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await handleExternalUpload(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <label className="netcard-file-btn">
                  👁 استعراض صورة خارجية
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await handleExternalUpload(f, true);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <p className="netcard-hint" style={{ marginBottom: 12 }}>
                {guestMode ? (
                  <>
                    اختر قالب محفظة جيب أو ارفع تصميمك. اضغط <strong>👁</strong> للمعاينة قبل الاختيار.
                    {designer.templateId && (
                      <>
                        {' '}
                        القالب النشط: <strong>{designer.templateId}</strong>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    كل قالب له تصميم مستقل — عند وضع الليبلات يُحفظ تلقائياً في قاعدة البيانات.
                    اضغط <strong>👁</strong> لاستعراض القالب قبل الاختيار، أو ارفع قالباً خارجياً للتصميم عليه.
                    {designer.templateId && (
                      <>
                        {' '}
                        القالب النشط حالياً: <strong>{designer.templateId}</strong>
                      </>
                    )}
                  </>
                )}
              </p>
              {thumbsLoading ? (
                <p className="netcard-hint">جاري تحميل القوالب…</p>
              ) : (
                <div className="netcard-gallery">
                  {BUILTIN_TEMPLATES.map((tpl) => {
                    const name = tpl.id;
                    const thumb = thumbMap.get(name);
                    const label = TEMPLATE_LABELS[name] ?? name;
                    return (
                      <div
                        key={name}
                        className={`netcard-tpl ${tpl.featured ? 'featured' : ''} ${designer.templateId === name ? 'selected' : ''}`}
                      >
                        <button type="button" className="netcard-tpl-main" onClick={() => pickTemplate(name)}>
                          {thumb ? (
                            <img src={thumb} alt={label} loading="lazy" />
                          ) : (
                            <div className="netcard-tpl-ph">{label}</div>
                          )}
                          <span>
                            {tpl.featured ? '⭐ ' : ''}
                            {label}
                            {(designer.savedSummary[name] ?? 0) > 0 && (
                              <span className="netcard-saved-dot" title="تصميم محفوظ">
                                {' '}
                                ✓
                              </span>
                            )}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="netcard-tpl-preview-btn"
                          title="استعراض القالب"
                          onClick={() => openBuiltInPreview(name)}
                        >
                          👁
                        </button>
                      </div>
                    );
                  })}
                  {customTemplates.map((tpl) => (
                    <div
                      key={tpl.id}
                      className={`netcard-tpl custom ${designer.templateId === tpl.id ? 'selected' : ''}`}
                    >
                      <button type="button" className="netcard-tpl-main" onClick={() => pickTemplate(tpl.id, tpl.base64)}>
                        <img src={tpl.thumb} alt={tpl.label} loading="lazy" />
                        <span>
                          📁 {tpl.label}
                          {(designer.savedSummary[tpl.id] ?? 0) > 0 && (
                            <span className="netcard-saved-dot" title="تصميم محفوظ">
                              {' '}
                              ✓
                            </span>
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="netcard-tpl-preview-btn"
                        title="استعراض القالب"
                        onClick={() => openCustomPreview(tpl)}
                      >
                        👁
                      </button>
                      <button
                        type="button"
                        className="netcard-tpl-delete-btn"
                        title="حذف القالب"
                        onClick={() => deleteCustom(tpl.id)}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {preview && (
          <div className="netcard-preview-overlay" onClick={() => setPreview(null)}>
            <div className="netcard-preview-modal" onClick={(e) => e.stopPropagation()}>
              <div className="netcard-preview-modal-head">
                <h3>معاينة: {preview.label}</h3>
                <button type="button" className="netcard-preview-close" onClick={() => setPreview(null)}>
                  ×
                </button>
              </div>
              <div className="netcard-preview-modal-body">
                <img src={preview.src} alt={preview.label} />
              </div>
              <div className="netcard-preview-modal-actions">
                <button type="button" className="netcard-btn primary" onClick={usePreviewTemplate}>
                  ✓ استخدام للتصميم
                </button>
                <button type="button" className="netcard-btn" onClick={() => setPreview(null)}>
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        )}

        {previewLoading && (
          <div className="netcard-preview-overlay">
            <p className="netcard-preview-loading">جاري تحميل المعاينة…</p>
          </div>
        )}

        {tab === 'design' && (
          <div className="netcard-panel active">
            <div className="netcard-section">
              <p className="netcard-section-title">
                {guestMode ? '① بيانات الشبكة' : '① بيانات الشبكة (اختياري — من البحث)'}
              </p>
              {!guestMode && (
                <CustomerPicker
                  customers={data.customers}
                  selected={selectedCustomer}
                  onSelect={setSelectedCustomer}
                  onClear={() => setSelectedCustomer(null)}
                  placeholder="ابحث لملء الاسم والكود والجوال تلقائياً…"
                />
              )}
              <div className="netcard-input-row">
                <label>
                  <span>اسم الشبكة</span>
                  <input value={fields.name} onChange={(e) => setField('name', e.target.value)} placeholder="شبكة النور" />
                </label>
                <label>
                  <span>رقم الكود</span>
                  <input value={fields.code} onChange={(e) => setField('code', e.target.value)} placeholder="22540" className="font-mono" />
                </label>
                <label>
                  <span>رقم الهاتف</span>
                  <input value={fields.phone} onChange={(e) => setField('phone', e.target.value)} placeholder="05XXXXXXXX" className="font-mono" />
                </label>
              </div>
              {!guestMode && (
                <>
                  <div className="netcard-btn-row" style={{ marginTop: 12 }}>
                    <button type="button" className="netcard-btn" onClick={downloadNetcardExcelTemplate}>
                      📥 تنزيل نموذج Excel
                    </button>
                    <label className="netcard-file-btn">
                      📊 استيراد Excel
                      <input
                        type="file"
                        accept=".xlsx,.xls"
                        hidden
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const buf = await f.arrayBuffer();
                          const rows = parseNetcardExcel(buf);
                          setExcelRows(rows);
                          if (rows[0]) setFields(rows[0]);
                          alert(`تم استيراد ${rows.length} صف`);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {excelRows.length > 0 && (
                      <span className="netcard-badge">{excelRows.length} صف</span>
                    )}
                  </div>
                  <p className="netcard-hint" style={{ marginTop: 8 }}>
                    نزّل النموذج أولاً — الأعمدة: <strong>اسم الشبكة | رقم الكود | رقم الهاتف</strong>
                  </p>
                </>
              )}
            </div>

            <div className="netcard-section">
              <div className="netcard-design-head">
                <p className="netcard-section-title" style={{ marginBottom: 0 }}>
                  ② منطقة التصميم
                  {designer.templateId && (
                    <span className="netcard-badge">قالب: {designer.templateId}</span>
                  )}
                </p>
                <div className="netcard-design-head-actions">
                  <button type="button" className="netcard-btn" onClick={goToTemplates}>
                    🔄 تغيير القالب
                  </button>
                  {designer.lastSavedAt && (
                    <span className="netcard-save-status" title="يُحفظ تلقائياً عند كل تعديل">
                      💾 محفوظ {formatSavedTime(designer.lastSavedAt)}
                    </span>
                  )}
                </div>
              </div>

              <div className="netcard-btn-row">
                {(['name', 'code', 'phone'] as LayerType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    className="netcard-btn"
                    style={{ borderColor: TYPE_COLORS[type], color: TYPE_COLORS[type] }}
                    onClick={() => designer.addLayer(type)}
                    disabled={!designer.bgLoaded}
                  >
                    + {TYPE_LABELS[type]}
                  </button>
                ))}
                <label className="netcard-file-btn">
                  + صورة
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={!designer.bgLoaded}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) designer.addImageLayer(f);
                      e.target.value = '';
                    }}
                  />
                </label>
                <button type="button" className="netcard-btn danger" onClick={designer.deleteLayer} disabled={!designer.selectedId}>
                  حذف الطبقة
                </button>
                <button type="button" className="netcard-btn" onClick={designer.undo}>
                  ↩ تراجع
                </button>
                <button
                  type="button"
                  className={`netcard-btn ${designer.previewMode ? 'primary' : ''}`}
                  onClick={() => designer.setPreviewMode(!designer.previewMode)}
                  disabled={!designer.bgLoaded}
                >
                  {designer.previewMode ? '⏹ إيقاف المعاينة' : '👁 معاينة التصدير'}
                </button>
              </div>

              {designer.previewMode && (
                <div className="netcard-preview-banner">
                  <strong>وضع المعاينة:</strong>{' '}
                  {excelRows.length > 0
                    ? `Excel — الصف الأول: ${excelRows[0].name} | ${excelRows[0].code} | ${excelRows[0].phone}`
                    : 'بالبيانات المدخلة (كما ستظهر عند التصدير)'}
                </div>
              )}

              <p className="netcard-hint" style={{ margin: '8px 0' }}>
                أضف الليبلات بالأزرار · انقر للتحديد · اسحب للنقل · اسحب الزوايا لتغيير الحجم
              </p>

              <div className="netcard-grid-2">
                <div>
                  <div className="netcard-canvas-box" ref={designer.containerRef}>
                    {designer.loading && <p className="netcard-placeholder">جاري تحميل القالب…</p>}
                    {!designer.loading && !designer.bgLoaded && (
                      <p className="netcard-placeholder">← ارجع واختر قالباً</p>
                    )}
                    <canvas
                      ref={designer.canvasRef}
                      style={{ display: designer.bgLoaded ? 'block' : 'none' }}
                      onPointerDown={designer.onPointerDown}
                      onPointerMove={designer.onPointerMove}
                      onPointerUp={designer.onPointerUp}
                      onPointerLeave={designer.onPointerUp}
                    />
                    {designer.bgLoaded && designer.canvasSize.w > 0 && (
                      <p className="netcard-canvas-size">
                        {designer.canvasSize.w} × {designer.canvasSize.h} px
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="netcard-export-btn"
                    onClick={() => designer.exportImage()}
                    disabled={!designer.bgLoaded || designer.layers.length === 0}
                  >
                    📥 تصدير صورة واحدة
                  </button>
                  <button
                    type="button"
                    className="netcard-export-btn netcard-wa-btn"
                    onClick={() => handleWhatsAppShare()}
                    disabled={!designer.bgLoaded || designer.layers.length === 0 || sharing}
                  >
                    {sharing ? '⏳ جاري الإرسال…' : '💬 مشاركة واتساب'}
                  </button>
                  {excelRows.length > 0 && (
                    <button
                      type="button"
                      className="netcard-export-btn netcard-export-all"
                      onClick={() => designer.exportAll(excelRows)}
                      disabled={!designer.bgLoaded || designer.layers.length === 0}
                    >
                      📥 تصدير كل صفوف Excel ({excelRows.length})
                    </button>
                  )}
                </div>

                <div className="netcard-sidebar">
                  <div className="netcard-section" style={{ marginBottom: 0 }}>
                    <p className="netcard-section-title">الطبقات</p>
                    <div className="netcard-layer-list">
                      {[...designer.layers].reverse().map((layer) => (
                        <div
                          key={layer.id}
                          className={`netcard-layer-item ${layer.id === designer.selectedId ? 'selected' : ''} ${!layer.visible ? 'hidden-layer' : ''}`}
                          onClick={() => designer.setSelectedId(layer.id)}
                        >
                          <input
                            type="checkbox"
                            checked={layer.visible}
                            onChange={(e) => {
                              e.stopPropagation();
                              designer.toggleVisible(layer.id);
                            }}
                          />
                          <span style={{ flex: 1 }}>{TYPE_LABELS[layer.type]}</span>
                        </div>
                      ))}
                      {designer.layers.length === 0 && (
                        <p className="netcard-hint">اضغط + لإضافة اسم أو كود أو هاتف</p>
                      )}
                    </div>
                  </div>

                  {designer.selectedLayer && designer.selectedLayer.type !== 'image' && (
                    <div className="netcard-section">
                      <p className="netcard-section-title">خصائص الطبقة</p>
                      <div className="netcard-props">
                        <label>
                          <span>حجم الخط</span>
                          <input
                            type="number"
                            min={8}
                            max={300}
                            value={designer.selectedLayer.fontSize}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, {
                                fontSize: parseInt(e.target.value) || 66,
                              })
                            }
                          />
                        </label>
                        <label>
                          <span>اللون</span>
                          <input
                            type="color"
                            value={designer.selectedLayer.color}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, { color: e.target.value })
                            }
                          />
                        </label>
                        <label>
                          <span>الخط</span>
                          <select
                            value={designer.selectedLayer.fontFamily}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, { fontFamily: e.target.value })
                            }
                          >
                            {FONT_OPTIONS.map((f) => (
                              <option key={f.value} value={f.value}>
                                {f.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          <span>محاذاة</span>
                          <select
                            value={designer.selectedLayer.textAlign}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, {
                                textAlign: e.target.value as CanvasTextAlign,
                              })
                            }
                          >
                            <option value="center">وسط</option>
                            <option value="right">يمين</option>
                            <option value="left">يسار</option>
                          </select>
                        </label>
                        <label>
                          <span>شفافية %</span>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={Math.round(designer.selectedLayer.opacity * 100)}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, {
                                opacity: parseInt(e.target.value) / 100,
                              })
                            }
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {designer.selectedLayer?.type === 'image' && (
                    <div className="netcard-section">
                      <p className="netcard-section-title">حجم الصورة</p>
                      <div className="netcard-props">
                        <label>
                          <span>العرض</span>
                          <input
                            type="number"
                            value={designer.selectedLayer.width}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, {
                                width: parseInt(e.target.value) || 100,
                              })
                            }
                          />
                        </label>
                        <label>
                          <span>الارتفاع</span>
                          <input
                            type="number"
                            value={designer.selectedLayer.height}
                            onChange={(e) =>
                              designer.updateLayer(designer.selectedLayer!.id, {
                                height: parseInt(e.target.value) || 100,
                              })
                            }
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {!designer.selectedLayer && designer.layers.length > 0 && (
                    <p className="netcard-hint">اضغط على طبقة لتعديلها — اسحبها على القالب</p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 text-center">
              <Button variant="secondary" onClick={() => setTab('templates')}>
                ← تغيير القالب
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
