import React, { useState, useEffect, useRef } from 'react';
import { ResizableSplitPane } from '../../components/layout/ResizableSplitPane';
import { NodeSearchSelector } from './components/NodeSearchSelector';
import { TreeView } from './components/TreeView';
import { BookPreview } from './components/reports/BookPreview';
import { BaseModuleConfig } from './types/baseModule.types';
import { GraphNode } from './types/tree.types';
import {
  fetchBaseObjects,
  fetchObjectTree,
  fetchReportPreview,
  exportReportHTML,
  exportReportPDF,
  BaseObjectDto,
} from './services/baseModuleService';

import { TemplateEditorModal } from './components/TemplateEditorModal';
import { RichTextEditorModal } from '../../../../frontend/src/components/RichTextEditorModal';
import { DbTemplateRecord } from './types/template.types';
import {
  fetchTemplateById,
  fetchTemplates,
  saveTemplate,
} from './services/baseModuleService';


// Backend / App API import
import { NodeEditorModal } from '../../components/NodeEditorModal';
import { GetObjectById, SaveParameterValue, UpdateObject, GetFilepathForObject, OpenFile } from '../../../../frontend/wailsjs/go/main/App';
import { main } from '../../../../frontend/wailsjs/go/models';

export const BaseModule: React.FC = () => {
  const [config, setConfig] = useState<BaseModuleConfig>({
    rootObjectId: null,
    maxDepth: 3,
    templateId: '',
  });

  const [availableObjects, setAvailableObjects] = useState<BaseObjectDto[]>([]);
  const [availableTemplates, setAvailableTemplates] = useState<DbTemplateRecord[]>([]);
  const [treeData, setTreeData] = useState<GraphNode | null>(null);
  const [reportHtml, setReportHtml] = useState<string>('');

  const [isLoadingObjects, setIsLoadingObjects] = useState<boolean>(true);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState<boolean>(true);
  const [isLoadingTree, setIsLoadingTree] = useState<boolean>(false);
  const [isLoadingReport, setIsLoadingReport] = useState<boolean>(false);

  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Template Modal State
  const [isTemplateEditorOpen, setIsTemplateEditorOpen] = useState<boolean>(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);

  // RichText Editor Modal State vanuit Rapport Preview
  const [isRichTextModalOpen, setIsRichTextModalOpen] = useState<boolean>(false);
  const [activeParamValue, setActiveParamValue] = useState<{
    id: string;
    objectId: string;
    content: string;
  } | null>(null);

  // Ref om scrollpositie van de rapport preview vast te houden
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const scrollPositionRef = useRef<number>(0);

  // 1. Haal alle objecten én sjablonen op bij de start
  useEffect(() => {
    let isMounted = true;
    setIsLoadingObjects(true);
    setIsLoadingTemplates(true);

    fetchBaseObjects().then((objects) => {
      if (isMounted) {
        setAvailableObjects(objects || []);
        setIsLoadingObjects(false);
      }
    });

    fetchTemplates().then((templates) => {
      if (isMounted) {
        const safeTemplates = templates || [];
        setAvailableTemplates(safeTemplates);
        setIsLoadingTemplates(false);

        if (safeTemplates.length > 0) {
          setConfig((prev) => ({ ...prev, templateId: safeTemplates[0].id }));
        }
      }
    });

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Haal de boomstructuur op zodra rootObjectId of maxDepth verandert
  useEffect(() => {
    if (!config.rootObjectId) {
      setTreeData(null);
      return;
    }

    let isMounted = true;
    setIsLoadingTree(true);

    fetchObjectTree(config.rootObjectId, config.maxDepth).then((data) => {
      if (isMounted) {
        setTreeData(data);
        setIsLoadingTree(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [config.rootObjectId, config.maxDepth]);

  // Helper functie om het rapport op te halen en de scroll-positie te herstellen
  const reloadReportPreview = async (preserveScroll = true) => {
    if (!config.rootObjectId || !config.templateId) {
      setReportHtml('');
      return;
    }

    if (preserveScroll && rightPaneRef.current) {
      scrollPositionRef.current = rightPaneRef.current.scrollTop;
    }

    setIsLoadingReport(true);
    try {
      const html = await fetchReportPreview(config.rootObjectId, config.maxDepth, config.templateId);
      setReportHtml(html || '');
    } catch (err) {
      console.error('Fout bij ophalen rapport-preview:', err);
      setReportHtml('<p style="color:red; padding: 16px;">Fout bij genereren rapportage.</p>');
    } finally {
      setIsLoadingReport(false);

      // Herstel de scroll-positie op de DOM na re-render
      if (preserveScroll && rightPaneRef.current) {
        requestAnimationFrame(() => {
          if (rightPaneRef.current) {
            rightPaneRef.current.scrollTop = scrollPositionRef.current;
          }
        });
      }
    }
  };

  // 3. Haal de rapportage HTML op zodra rootObjectId, maxDepth of templateId verandert
  useEffect(() => {
    reloadReportPreview(false);
  }, [config.rootObjectId, config.maxDepth, config.templateId]);


  // KLIK-AFHANDELING VOOR BIJLAGE POPUP DIRECT OP DE PREVIEW CONTAINER
  // KLIK-AFHANDELING VOOR PREVIEW CONTAINER (BIJLAGEN & ARCHIEF BESTANDEN VIA CTRL+KLIK)
  useEffect(() => {
    const previewContainer = rightPaneRef.current;
    if (!previewContainer) return;

    const handlePreviewClick = async (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const link = target.closest('a');
      if (!link) return;

      // Haal het object ID op uit alle mogelijke attributen of de href
      let objectId = link.getAttribute('data-object-id') || link.getAttribute('data-id');
      const href = link.getAttribute('href') || '';

      if (!objectId && href.includes('#')) {
        const cleanHash = href.substring(1).replace('node-', '');
        if (cleanHash.length > 10) {
          objectId = cleanHash;
        }
      }

      // Alleen bij Ctrl + Klik én een geldig object ID proberen we een bestand te openen
      if (e.ctrlKey && objectId) {
        e.preventDefault();
        e.stopPropagation();

        try {
          const filePath = await GetFilepathForObject(objectId);
          if (filePath) {
            await OpenFile(filePath);
            return;
          } else {
            console.log("Dit object heeft geen gekoppeld archiefbestand.");
            alert("Dit object heeft geen gekoppeld archiefbestand.");
          }
        } catch (err) {
          console.log("Fout bij ophalen bestand via backend:", err);
        }
        return;
      }

      // --- Bestaande logica voor bijlage popup (enkele klik zonder Ctrl) ---
      if (!href || !href.startsWith('#')) return;

      const rawHash = href.substring(1);
      const cleanId = rawHash.replace('node-', '');

      const allAppendices = document.querySelectorAll('.v2-appendix-item');
      let appendixItem: HTMLElement | null = null;

      for (const app of Array.from(allAppendices)) {
        const appId = app.id;
        const cleanAppId = appId.replace('node-', '');

        if (appId === rawHash || cleanAppId === cleanId || appId.includes(cleanId)) {
          appendixItem = app as HTMLElement;
          break;
        }
      }

      if (appendixItem) {
        e.preventDefault();
        e.stopPropagation();

        const titleEl = appendixItem.querySelector('h3') || appendixItem.querySelector('h2');
        const title = titleEl ? titleEl.textContent : 'Bijlage';
        const clone = appendixItem.cloneNode(true);

        const titleContainer = document.getElementById('appendix-modal-title');
        const contentContainer = document.getElementById('appendix-modal-content');
        const overlay = document.getElementById('appendix-modal-overlay');

        if (titleContainer) titleContainer.textContent = title;
        if (contentContainer) {
          contentContainer.innerHTML = '';
          contentContainer.appendChild(clone);
        }
        if (overlay) overlay.style.display = 'flex';
      }
    };

    previewContainer.addEventListener('click', handlePreviewClick);
    return () => {
      previewContainer.removeEventListener('click', handlePreviewClick);
    };
  }, [reportHtml]);
  // DUBBELKLIK AFHANDELING VOOR RICHTEXT IN DE BIJLAGE POPUP
  useEffect(() => {
    const modalContent = document.getElementById('appendix-modal-content');
    if (!modalContent) return;

    const handleModalDblClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // Zoek of er gedubbelklikt is op een element met data-param-value-id (of een parent daarvan)
      const editableEl = target.closest('[data-param-value-id]') as HTMLElement;
      if (!editableEl) return;

      const paramValueId = editableEl.getAttribute('data-param-value-id');
      if (!paramValueId) return;

      // Zoek het bijbehorende object ID (vaak te vinden via een data-attribute op het element of de parent)
      const objectIdEl = editableEl.closest('[data-object-id]') as HTMLElement;
      const objectId = objectIdEl ? objectIdEl.getAttribute('data-object-id') : config.rootObjectId;

      if (paramValueId && objectId) {
        // Sluit de bijlage popup zodat de editor goed in beeld komt
        const overlay = document.getElementById('appendix-modal-overlay');
        if (overlay) overlay.style.display = 'none';

        // Open de RichTextEditorModal via je bestaande functie
        handleOpenRichTextEditorFromReport(paramValueId, objectId);
      }
    };

    modalContent.addEventListener('dblclick', handleModalDblClick);
    return () => {
      modalContent.removeEventListener('dblclick', handleModalDblClick);
    };
  }, [reportHtml]); // Wordt ververst als de rapport-HTML wijzigt


  const handleConfigChange = <K extends keyof BaseModuleConfig>(
    key: K,
    value: BaseModuleConfig[K]
  ) => {
    setConfig((prev: BaseModuleConfig) => ({ ...prev, [key]: value }));
  };


  // AFHANDELING DUBBELKLIK OP RICHTEXT IN PREVIEW
  const handleOpenRichTextEditorFromReport = (paramValueId: string, objectId: string) => {
    // Haal de bestaande HTML-inhoud op uit de DOM-elementen van de preview
    const clickedElement = document.querySelector(`[data-param-value-id="${paramValueId}"]`);
    const existingContent = clickedElement ? clickedElement.innerHTML : '';

    setActiveParamValue({
      id: paramValueId,
      objectId: objectId,
      content: existingContent,
    });
    setIsRichTextModalOpen(true);
  };

  // OPSLAAN VAN BEWERKTE RICHTEXT
  const handleSaveRichText = async (newContent: string) => {
    if (!activeParamValue) return;

    try {
      // Bewaar het bijgewerkte record in SQLite via Wails App binding
      await SaveParameterValue(
        new main.ParameterValueEntity({
          id: activeParamValue.id,
          targetId: activeParamValue.objectId,
          value: newContent,
          updatedAt: new Date().toISOString(),
        })
      );

      setIsRichTextModalOpen(false);
      setActiveParamValue(null);

      // Rapport verversen met behoud van scroll-positie
      await reloadReportPreview(true);
    } catch (err) {
      console.error('Fout bij opslaan parameterwaarde uit rapport:', err);
      alert(`Er is een fout opgetreden bij het opslaan: ${err}`);
    }
  };

  const handleExportHTML = async () => {
    if (!config.rootObjectId || !config.templateId) return;
    setIsExporting(true);
    try {
      const filePath = await exportReportHTML(config.rootObjectId, config.maxDepth, config.templateId);
      alert(`HTML-rapport succesvol geëxporteerd naar:\n${filePath}`);
    } catch (err) {
      alert(`Fout bij exporteren HTML: ${err}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPDF = async () => {
    if (!config.rootObjectId || !config.templateId) return;
    setIsExporting(true);
    try {
      const filePath = await exportReportPDF(config.rootObjectId, config.maxDepth, config.templateId);
      alert(`PDF-rapport succesvol geëxporteerd naar:\n${filePath}`);
    } catch (err) {
      alert(`Fout bij exporteren PDF:\n${err}`);
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenEditTemplate = () => {
    if (!config.templateId) return;
    setEditingTemplateId(config.templateId);
    setIsTemplateEditorOpen(true);
  };

  const handleOpenNewTemplate = () => {
    setEditingTemplateId(null);
    setIsTemplateEditorOpen(true);
  };

  const handleSaveTemplate = async (templateData: Partial<DbTemplateRecord>) => {
    try {
      const savedRecord = await saveTemplate(templateData);

      if (savedRecord && savedRecord.id) {
        setEditingTemplateId(savedRecord.id);
        setConfig((prev) => ({ ...prev, templateId: savedRecord.id }));
      }

      const templates = await fetchTemplates();
      setAvailableTemplates(templates || []);

      setIsTemplateEditorOpen(false);
    } catch (error) {
      console.error('Fout bij opslaan van sjabloon:', error);
    }
  };

  // NodeEditorModal State
  const [selectedObjectForEdit, setSelectedObjectForEdit] = useState<main.ObjectEntity | null>(null);
  const [isNodeEditorOpen, setIsNodeEditorOpen] = useState<boolean>(false);

  // Universele functie om de NodeEditorModal te openen op basis van objectId
  const openObjectEditorById = async (objectId: string) => {
    try {
      const obj = await GetObjectById(objectId);
      if (obj) {
        setSelectedObjectForEdit(obj);
        setIsNodeEditorOpen(true);
      }
    } catch (err) {
      console.error(`Fout bij ophalen object met ID ${objectId}:`, err);
      alert(`Fout bij ophalen object details: ${err}`);
    }
  };

  const handleOpenEditor = (node: GraphNode) => {
    openObjectEditorById(node.id);
  };

  const handleOpenObjectEditorFromReport = (objectId: string) => {
    openObjectEditorById(objectId);
  };

  const handleNodeEditorSave = async (updatedNode: main.ObjectEntity) => {
    try {
      // 1. Schrijf de wijzigingen aan het object (zoals het label) daadwerkelijk weg naar SQLite
      await UpdateObject(updatedNode);

      // 2. Ververs de boomstructuur in de state
      if (config.rootObjectId) {
        const refreshedTree = await fetchObjectTree(config.rootObjectId, config.maxDepth);
        setTreeData(refreshedTree);
      }

      // 3. Hergenereer de rapport-preview zodat de nieuwe titel direct zichtbaar is
      await reloadReportPreview(true);
    } catch (err) {
      console.error('Fout bij opslaan van object in BaseModule:', err);
    }
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', width: '100%' }}>
      {/* KOPBALK */}
      <header
        style={{
          padding: '10px 20px',
          backgroundColor: '#f5f5f7',
          borderBottom: '1px solid #ddd',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexShrink: 0,
          gap: '16px',
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 600 }}>Basismodule</h1>
          <span style={{ fontSize: '0.8rem', color: '#666' }}>
            Kennis- & Informatiesysteem Workspace
          </span>
        </div>

        {/* CONTROLS */}
        <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <label style={{ fontSize: '0.75rem', color: '#555', fontWeight: 500 }}>
              Centraal Object {isLoadingObjects && '(laden...)'}
            </label>
            <NodeSearchSelector
              items={availableObjects}
              selectedId={config.rootObjectId}
              onSelect={(selectedObject) => {
                handleConfigChange('rootObjectId', selectedObject.id);
              }}
              placeholder="Zoek op label..."
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <label style={{ fontSize: '0.75rem', color: '#555', fontWeight: 500 }}>
              Niveaus Diep
            </label>
            <select
              value={config.maxDepth}
              onChange={(e) => handleConfigChange('maxDepth', Number(e.target.value))}
              style={{
                padding: '6px 8px',
                fontSize: '0.85rem',
                borderRadius: '4px',
                border: '1px solid #767676',
                backgroundColor: '#fff',
                color: '#1a1a1a',
              }}
            >
              {[1, 2, 3, 4, 5].map((depth) => (
                <option key={depth} value={depth}>
                  {depth} {depth === 1 ? 'niveau' : 'niveaus'}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <label style={{ fontSize: '0.75rem', color: '#555', fontWeight: 500 }}>
              Template {isLoadingTemplates && '(laden...)'}
            </label>
            <div style={{ display: 'flex', gap: '6px' }}>
              <select
                value={config.templateId}
                onChange={(e) => handleConfigChange('templateId', e.target.value)}
                disabled={isLoadingTemplates || availableTemplates.length === 0}
                style={{
                  padding: '6px 8px',
                  fontSize: '0.85rem',
                  borderRadius: '4px',
                  border: '1px solid #767676',
                  backgroundColor: '#fff',
                  color: '#1a1a1a',
                  minWidth: '160px',
                }}
              >
                {availableTemplates.length === 0 ? (
                  <option value="">(Geen sjablonen)</option>
                ) : (
                  availableTemplates.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))
                )}
              </select>

              <button
                onClick={handleOpenEditTemplate}
                disabled={!config.templateId}
                title={config.templateId ? 'Sjabloon bewerken' : 'Selecteer eerst een sjabloon'}
                style={{
                  padding: '6px 10px',
                  fontSize: '0.85rem',
                  borderRadius: '4px',
                  border: '1px solid #ccc',
                  backgroundColor: '#fff',
                  cursor: config.templateId ? 'pointer' : 'not-allowed',
                  opacity: config.templateId ? 1 : 0.5,
                }}
              >
                ⚙️
              </button>

              <button
                onClick={handleOpenNewTemplate}
                title="Nieuw sjabloon toevoegen"
                style={{
                  padding: '6px 10px',
                  fontSize: '0.85rem',
                  borderRadius: '4px',
                  border: '1px solid #005fb8',
                  backgroundColor: '#fff',
                  color: '#005fb8',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                +
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <label style={{ fontSize: '0.75rem', color: '#555', fontWeight: 500 }}>
              Export
            </label>
            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                onClick={handleExportHTML}
                disabled={!config.rootObjectId || !config.templateId || isExporting}
                style={{
                  padding: '6px 12px',
                  fontSize: '0.85rem',
                  borderRadius: '4px',
                  border: '1px solid #005fb8',
                  backgroundColor: '#005fb8',
                  color: '#fff',
                  cursor: config.rootObjectId && config.templateId && !isExporting ? 'pointer' : 'not-allowed',
                  opacity: config.rootObjectId && config.templateId && !isExporting ? 1 : 0.6,
                }}
              >
                HTML
              </button>
              <button
                onClick={handleExportPDF}
                disabled={!config.rootObjectId || !config.templateId || isExporting}
                style={{
                  padding: '6px 12px',
                  fontSize: '0.85rem',
                  borderRadius: '4px',
                  border: '1px solid #28a745',
                  backgroundColor: '#28a745',
                  color: '#fff',
                  cursor: config.rootObjectId && config.templateId && !isExporting ? 'pointer' : 'not-allowed',
                  opacity: config.rootObjectId && config.templateId && !isExporting ? 1 : 0.6,
                }}
              >
                PDF
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* HOOFDINHOUD MET SPLIT-PANE */}
      <div style={{ flex: 1, overflow: 'hidden' }}>
        <ResizableSplitPane
          initialLeftWidthPercent={50}
          minWidthPixels={300}
          left={
            <div style={{ backgroundColor: '#fafafa', height: '100%', overflow: 'hidden' }}>
              {isLoadingTree ? (
                <div style={{ padding: '24px', color: '#666', fontSize: '0.9rem' }}>
                  Boomstructuur laden uit database...
                </div>
              ) : treeData ? (
                <TreeView
                  centralNode={treeData}
                  onSelectCentral={(id) => handleConfigChange('rootObjectId', id)}
                  onOpenEditor={handleOpenEditor}
                />
              ) : (
                <div style={{ padding: '24px', color: '#666', fontStyle: 'italic', fontSize: '0.9rem' }}>
                  Selecteer een centraal object in de bovenbalk om de grafische boomstructuur te tonen.
                </div>
              )}
            </div>
          }
          right={
            <div
              ref={rightPaneRef}
              style={{ backgroundColor: '#eef1f5', height: '100%', overflowY: 'auto', boxSizing: 'border-box' }}
            >
              {isLoadingReport ? (
                <div style={{ padding: '24px', color: '#666', fontSize: '0.9rem' }}>
                  Rapportage genereren...
                </div>
              ) : config.rootObjectId ? (
                config.templateId ? (
                  <BookPreview
                    htmlContent={reportHtml}
                    onOpenObjectEditor={handleOpenObjectEditorFromReport}
                    onOpenRichTextEditor={handleOpenRichTextEditorFromReport}
                  />
                ) : (
                  <div style={{ padding: '24px', color: '#666', fontStyle: 'italic', fontSize: '0.9rem' }}>
                    Geen sjabloon geselecteerd. Klik op <strong>+</strong> om een nieuw sjabloon aan te maken.
                  </div>
                )
              ) : (
                <div style={{ padding: '24px', color: '#666', fontStyle: 'italic', fontSize: '0.9rem' }}>
                  Selecteer een object om de rapportage-preview te genereren.
                </div>
              )}
            </div>
          }
        />
      </div>
      {/* Node Editor Modal voor sowieso Ctrl-klik (Tree) & Dubbelklik titel (Report) */}
      <NodeEditorModal
        node={selectedObjectForEdit}
        isOpen={isNodeEditorOpen}
        onClose={() => {
          setIsNodeEditorOpen(false);
          setSelectedObjectForEdit(null);
        }}
        onSave={handleNodeEditorSave}
      />

      {/* Template Editor Modal */}
      {isTemplateEditorOpen && (
        <TemplateEditorModal
          templateId={editingTemplateId}
          fetchTemplateById={fetchTemplateById}
          onClose={() => setIsTemplateEditorOpen(false)}
          onSave={handleSaveTemplate}
        />
      )}

      {/* RichText Editor Modal vanuit Rapport Preview */}
      {isRichTextModalOpen && activeParamValue && (
        <RichTextEditorModal
          isOpen={isRichTextModalOpen}
          initialValue={activeParamValue.content}
          title="Tekst bewerken uit rapportage"
          availableObjects={availableObjects} // <--- Geef de geladen objectenlijst door
          onClose={() => {
            setIsRichTextModalOpen(false);
            setActiveParamValue(null);
          }}
          onSave={handleSaveRichText}
        />
      )}

      {/* Globale Bijlage Popup Modal voor Live Preview */}
      <div
        id="appendix-modal-overlay"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            document.getElementById('appendix-modal-overlay')!.style.display = 'none';
          }
        }}
        style={{ display: 'none', position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, alignItems: 'center', justifyContent: 'center', padding: '20px' }}
      >
        <div style={{ background: '#fff', borderRadius: '8px', maxWidth: '750px', width: '100%', maxHeight: '85vh', display: 'flex', flexDirection: 'column', boxShadow: '0 10px 25px rgba(0,0,0,0.2)', overflow: 'hidden' }}>
          <div style={{ padding: '14px 20px', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '1.1rem', color: '#0f172a' }} id="appendix-modal-title">Bijlage</strong>
            <button
              onClick={() => document.getElementById('appendix-modal-overlay')!.style.display = 'none'}
              style={{ background: 'none', border: 'none', fontSize: '1.4rem', cursor: 'pointer', color: '#64748b', padding: '0 4px', lineHeight: 1 }}
            >
              &times;
            </button>
          </div>
          <div id="appendix-modal-content" style={{ padding: '24px', overflowY: 'auto', flex: 1, fontSize: '0.95rem', lineHeight: 1.6, color: '#1e293b' }}></div>
          <div style={{ padding: '12px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={() => document.getElementById('appendix-modal-overlay')!.style.display = 'none'}
              style={{ background: '#0284c7', color: '#fff', border: 'none', padding: '8px 16px', borderRadius: '4px', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 }}
            >
              Sluiten
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};