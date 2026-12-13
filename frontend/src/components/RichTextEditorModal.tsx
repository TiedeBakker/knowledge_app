//frontend/src/components/RichTextEditorModal.tsx
import React, { useEffect, useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import Paragraph from '@tiptap/extension-paragraph';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import Highlight from '@tiptap/extension-highlight';
import { TextStyle } from '@tiptap/extension-text-style';
import { Color } from '@tiptap/extension-color';
import CodeBlock from '@tiptap/extension-code-block';
import Link from '@tiptap/extension-link';
import { Table } from '@tiptap/extension-table';
import { TableRow } from '@tiptap/extension-table-row';
import { TableHeader } from '@tiptap/extension-table-header';
import { TableCell } from '@tiptap/extension-table-cell';
import {
  Bold, Italic, List, ListOrdered, Heading1, Heading2,
  Quote, X, Save, Highlighter, Palette,
  Maximize2, Minimize2, Code, Link as LinkIcon, Unlink,
  Table as TableIcon, Trash2
} from 'lucide-react';

// Importeer de NodeSearchSelector
import { NodeSearchSelector } from '../modules/base-module/components/NodeSearchSelector';
import { SearchableObject } from '../modules/base-module/utils/searchUtils';
import { ImageModal, ImageModalData } from './modals/ImageModal';
import { resolveMediaHtml } from '../utils/mediaHelper';
import { GetPhotoFilePath } from '../../wailsjs/go/main/App';
import { DrawingModal, DrawingModalData } from './modals/DrawingModal';
import { Node } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer } from '@tiptap/react';

// 1. De React component die de tekening in de editor toont (inclusief achtergrond en kader)
const DrawingNodeView = ({ node }: { node: any }) => {
  const svgContent = node.attrs['svg-content'] || '';
  const width = node.attrs['data-width'] || '100%';
  const layout = node.attrs['data-layout'] || 'center';
  const textFlow = node.attrs['data-text-flow'] || 'no-wrap';

  const bgColor = node.attrs['data-bg-color'] || '#ffffff';
  const hasBorder = node.attrs['data-has-border'] === 'true';
  const borderColor = node.attrs['data-border-color'] || '#cbd5e1';
  const borderWidth = node.attrs['data-border-width'] || '1px';
  const caption = node.attrs['data-caption'] || '';

  // Bepaal wrapper styling (float / marge / breedte)
  let wrapperStyle: React.CSSProperties = {
    width: width,
    maxWidth: '100%',
    boxSizing: 'border-box',
  };

  if (textFlow === 'wrap' && width !== '100%') {
    if (layout === 'inline-right') {
      wrapperStyle = { ...wrapperStyle, float: 'right', margin: '0.25rem 0 0.75rem 1.5rem', clear: 'none', display: 'block' };
    } else if (layout === 'inline-left') {
      wrapperStyle = { ...wrapperStyle, float: 'left', margin: '0.25rem 1.5rem 0.75rem 0', clear: 'none', display: 'block' };
    } else {
      wrapperStyle = { ...wrapperStyle, float: 'none', margin: '1.5rem auto', clear: 'both', display: 'block', textAlign: 'center' };
    }
  } else {
    wrapperStyle = { ...wrapperStyle, float: 'none', margin: '1.5rem auto', clear: 'both', display: 'block', textAlign: 'center' };
  }

  // Container styling voor achtergrond en kader
  let containerStyle: React.CSSProperties = {
    width: '100%',
    maxWidth: '100%',
    display: 'block',
    backgroundColor: bgColor,
  };

  if (hasBorder) {
    containerStyle = {
      ...containerStyle,
      border: `${borderWidth} solid ${borderColor}`,
      borderRadius: '4px',
      overflow: 'hidden',
    };
  }

  return (
    <NodeViewWrapper className="drawing-wrapper" style={wrapperStyle}>
      <div
        className="svg-container"
        dangerouslySetInnerHTML={{ __html: svgContent }}
        style={containerStyle}
      />
      {caption && (
        <figcaption style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '4px', textAlign: 'center' }}>
          {caption}
        </figcaption>
      )}
    </NodeViewWrapper>
  );
};

// 2. De Tiptap Node Extensie (inclusief verwerking van achtergrond en kader in HTML/PDF)
const CustomDrawing = Node.create({
  name: 'drawing',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      'svg-content': {
        default: '',
        parseHTML: (element) => {
          const container = element.querySelector('.svg-container');
          const svg = element.querySelector('svg');
          return container?.innerHTML || (svg ? svg.outerHTML : '');
        },
        renderHTML: (attributes) => ({
          'svg-content': attributes['svg-content'],
        }),
      },
      'data-width': {
        default: '100%',
        parseHTML: (element) => element.getAttribute('data-width') || '100%',
        renderHTML: (attributes) => ({ 'data-width': attributes['data-width'] || '100%' }),
      },
      'data-layout': {
        default: 'center',
        parseHTML: (element) => element.getAttribute('data-layout') || 'center',
        renderHTML: (attributes) => ({ 'data-layout': attributes['data-layout'] || 'center' }),
      },
      'data-text-flow': {
        default: 'no-wrap',
        parseHTML: (element) => element.getAttribute('data-text-flow') || 'no-wrap',
        renderHTML: (attributes) => ({ 'data-text-flow': attributes['data-text-flow'] || 'no-wrap' }),
      },
      'data-caption': {
        default: '',
        parseHTML: (element) => element.querySelector('figcaption')?.textContent || element.getAttribute('data-caption') || '',
        renderHTML: (attributes) => (attributes['data-caption'] ? { 'data-caption': attributes['data-caption'] } : {}),
      },
      'data-bg-color': {
        default: '#ffffff',
        parseHTML: (element) => element.getAttribute('data-bg-color') || '#ffffff',
        renderHTML: (attributes) => ({ 'data-bg-color': attributes['data-bg-color'] || '#ffffff' }),
      },
      'data-has-border': {
        default: 'false',
        parseHTML: (element) => element.getAttribute('data-has-border') || 'false',
        renderHTML: (attributes) => ({ 'data-has-border': attributes['data-has-border'] || 'false' }),
      },
      'data-border-color': {
        default: '#cbd5e1',
        parseHTML: (element) => element.getAttribute('data-border-color') || '#cbd5e1',
        renderHTML: (attributes) => ({ 'data-border-color': attributes['data-border-color'] || '#cbd5e1' }),
      },
      'data-border-width': {
        default: '1px',
        parseHTML: (element) => element.getAttribute('data-border-width') || '1px',
        renderHTML: (attributes) => ({ 'data-border-width': attributes['data-border-width'] || '1px' }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'figure.drawing-wrapper' }];
  },

  renderHTML({ HTMLAttributes }) {
    const svgContent = HTMLAttributes['svg-content'] || '';
    const width = HTMLAttributes['data-width'] || '100%';
    const layout = HTMLAttributes['data-layout'] || 'center';
    const textFlow = HTMLAttributes['data-text-flow'] || 'no-wrap';
    const caption = HTMLAttributes['data-caption'] || '';

    const bgColor = HTMLAttributes['data-bg-color'] || '#ffffff';
    const hasBorder = HTMLAttributes['data-has-border'] === 'true';
    const borderColor = HTMLAttributes['data-border-color'] || '#cbd5e1';
    const borderWidth = HTMLAttributes['data-border-width'] || '1px';

    const figure = document.createElement('figure');
    figure.className = 'drawing-wrapper';
    figure.setAttribute('data-width', width);
    figure.setAttribute('data-layout', layout);
    figure.setAttribute('data-text-flow', textFlow);
    if (caption) figure.setAttribute('data-caption', caption);

    // Bewaar de attributen ook in de HTML zodat parseHTML ze later weer kan uitlezen
    figure.setAttribute('data-bg-color', bgColor);
    figure.setAttribute('data-has-border', String(hasBorder));
    figure.setAttribute('data-border-color', borderColor);
    figure.setAttribute('data-border-width', borderWidth);

    // Dynamische styling op basis van layout en tekstomloop
    let cssText = `width: ${width} !important; max-width: 100% !important; box-sizing: border-box !important;`;

    if (textFlow === 'wrap' && width !== '100%') {
      if (layout === 'inline-right') {
        cssText += ' float: right !important; margin: 0.25rem 0 0.75rem 1.5rem !important; clear: none !important; display: block !important;';
      } else if (layout === 'inline-left') {
        cssText += ' float: left !important; margin: 0.25rem 1.5rem 0.75rem 0 !important; clear: none !important; display: block !important;';
      } else {
        cssText += ' display: block !important; margin: 1.5rem auto !important; text-align: center !important;';
      }
    } else {
      cssText += ' display: block !important; float: none !important; clear: both !important; margin: 1.5rem auto !important; text-align: center !important;';
    }

    figure.setAttribute('style', cssText);

    const div = document.createElement('div');
    div.className = 'svg-container';

    // Achtergrondkleur en kader toepassen op de container
    let containerStyle = `width: 100% !important; max-width: 100% !important; display: block !important; background-color: ${bgColor} !important;`;
    if (hasBorder) {
      containerStyle += ` border: ${borderWidth} solid ${borderColor} !important; border-radius: 4px; overflow: hidden;`;
    }
    div.setAttribute('style', containerStyle);
    div.innerHTML = svgContent;

    const svgEl = div.querySelector('svg');
    if (svgEl) {
      svgEl.removeAttribute('width');
      svgEl.removeAttribute('height');
      svgEl.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      svgEl.setAttribute('style', 'width: 100% !important; height: auto !important; display: block !important; max-width: 100% !important;');
    }

    figure.appendChild(div);

    if (caption) {
      const figcaption = document.createElement('figcaption');
      figcaption.setAttribute('style', 'font-size: 0.85rem; color: #64748b; margin-top: 4px; text-align: center;');
      figcaption.textContent = caption;
      figure.appendChild(figcaption);
    }

    return figure;
  },

  addNodeView() {
    return ReactNodeViewRenderer(DrawingNodeView);
  },
});
const alignAttrSpec = {
  default: 'left',
  parseHTML: (element: HTMLElement) => element.getAttribute('data-align') || 'left',
  renderHTML: (attributes: Record<string, any>) => ({
    'data-align': attributes['data-align'] || 'left',
  }),
};

const CustomTableCell = TableCell.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-align': alignAttrSpec,
    };
  },
});

const CustomTableHeader = TableHeader.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-align': alignAttrSpec,
    };
  },
});

const CustomTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-width': {
        default: '100%',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-width') || '100%',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-width': attributes['data-width'] || '100%',
        }),
      },
      'data-text-flow': {
        default: 'below',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-text-flow') || 'below',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-text-flow': attributes['data-text-flow'] || 'below',
        }),
      },
      'data-first-col-width': {
        default: 'auto',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-first-col-width') || 'auto',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-first-col-width': attributes['data-first-col-width'] || 'auto',
        }),
      },
      'data-caption': {
        default: '',
        parseHTML: (element: HTMLElement) => element.getAttribute('data-caption') || '',
        renderHTML: (attributes: Record<string, any>) => ({
          'data-caption': attributes['data-caption'] || '',
        }),
      },
    };
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'table',
      {
        ...HTMLAttributes,
        'data-width': HTMLAttributes['data-width'] || '100%',
        'data-text-flow': HTMLAttributes['data-text-flow'] || 'below',
        'data-first-col-width': HTMLAttributes['data-first-col-width'] || 'auto',
        'data-caption': HTMLAttributes['data-caption'] || '',
      },
      0,
    ];
  },
});

// Custom Tiptap Link extension met 'data-object-id' ondersteuning
const CustomLink = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      'data-object-id': {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-object-id'),
        renderHTML: (attributes: Record<string, any>) => {
          if (!attributes['data-object-id']) return {};
          return { 'data-object-id': attributes['data-object-id'] };
        },
      },
    };
  },
});

const CustomImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        parseHTML: (element) => {
          const img = element.tagName === 'FIGURE' ? element.querySelector('img') : element;
          return img?.getAttribute('src');
        },
      },
      'data-media-id': {
        default: null,
        parseHTML: (element) => {
          const figure = element.closest('figure') || (element.tagName === 'FIGURE' ? element : null);
          const img = element.tagName === 'FIGURE' ? element.querySelector('img') : element;
          return figure?.getAttribute('data-media-id') || img?.getAttribute('data-media-id');
        },
        renderHTML: (attributes) => {
          if (!attributes['data-media-id']) return {};
          return { 'data-media-id': attributes['data-media-id'] };
        },
      },
      'data-layout': {
        default: 'inline-left',
        parseHTML: (element) => {
          const figure = element.closest('figure') || (element.tagName === 'FIGURE' ? element : null);
          const img = element.tagName === 'FIGURE' ? element.querySelector('img') : element;
          return figure?.getAttribute('data-layout') || img?.getAttribute('data-layout');
        },
        renderHTML: (attributes) => {
          if (!attributes['data-layout']) return {};
          return { 'data-layout': attributes['data-layout'] };
        },
      },
      'data-width': {
        default: '50%',
        parseHTML: (element) => {
          const figure = element.closest('figure') || (element.tagName === 'FIGURE' ? element : null);
          return figure?.getAttribute('data-width') || '50%';
        },
        renderHTML: (attributes) => {
          if (!attributes['data-width']) return {};
          return { 'data-width': attributes['data-width'] };
        },
      },
      'data-text-flow': {
        default: 'wrap',
        parseHTML: (element) => {
          const figure = element.closest('figure') || (element.tagName === 'FIGURE' ? element : null);
          return figure?.getAttribute('data-text-flow') || 'wrap';
        },
        renderHTML: (attributes) => {
          if (!attributes['data-text-flow']) return {};
          return { 'data-text-flow': attributes['data-text-flow'] };
        },
      },
      'data-caption': {
        default: '',
        parseHTML: (element) => {
          const figure = element.closest('figure') || (element.tagName === 'FIGURE' ? element : null);
          const img = element.tagName === 'FIGURE' ? element.querySelector('img') : element;
          const figcaption = figure?.querySelector('figcaption');
          return figcaption?.textContent || figure?.getAttribute('data-caption') || img?.getAttribute('data-caption') || img?.getAttribute('alt') || '';
        },
        renderHTML: (attributes) => {
          if (!attributes['data-caption']) return {};
          return {
            'data-caption': attributes['data-caption'],
            alt: attributes['data-caption'],
            title: attributes['data-caption'],
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure',
        getAttrs: (node) => {
          const element = node as HTMLElement;
          return element.querySelector('img') ? null : false;
        },
      },
      {
        tag: 'img[src]',
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const layout = HTMLAttributes['data-layout'] || 'inline-left';
    const width = HTMLAttributes['data-width'] || '50%';
    const textFlow = HTMLAttributes['data-text-flow'] || 'wrap';
    const caption = HTMLAttributes['data-caption'] || '';
    const mediaId = HTMLAttributes['data-media-id'] || '';

    const figure = document.createElement('figure');
    figure.setAttribute('data-layout', layout);
    figure.setAttribute('data-width', width);
    figure.setAttribute('data-text-flow', textFlow);
    if (mediaId) figure.setAttribute('data-media-id', mediaId);
    if (caption) figure.setAttribute('data-caption', caption);

    figure.className = `image-wrapper layout-${layout}`;
    figure.style.width = width;
    figure.style.boxSizing = 'border-box';

    if (textFlow === 'wrap' && width !== '100%') {
      if (layout === 'inline-right') {
        figure.style.cssText += 'float: right !important; margin: 0.25rem 0 0.75rem 1.5rem !important; clear: none !important;';
      } else {
        figure.style.cssText += 'float: left !important; margin: 0.25rem 1.5rem 0.75rem 0 !important; clear: none !important;';
      }
    } else {
      figure.style.cssText += 'float: none !important; display: block !important; clear: both !important; margin: 1.5rem auto !important;';
    }

    const img = document.createElement('img');
    img.setAttribute('src', HTMLAttributes['src'] || '');
    if (mediaId) img.setAttribute('data-media-id', mediaId);
    if (caption) {
      img.setAttribute('data-caption', caption);
      img.setAttribute('alt', caption);
      img.setAttribute('title', caption);
    }
    figure.appendChild(img);

    if (caption) {
      const figcaption = document.createElement('figcaption');
      figcaption.textContent = caption;
      figure.appendChild(figcaption);
    }

    return figure;
  },
});

const CustomParagraph = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      class: {
        default: null,
        parseHTML: (element) => element.getAttribute('class'),
        renderHTML: (attributes) => {
          if (!attributes.class) return {};
          return { class: attributes.class };
        },
      },
    };
  },
});

const normalizeFontScaleValue = (raw: string): string | null => {
  const cleaned = raw.trim().replace('%', '').replace(',', '.');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0 || num > 1000) return null;
  return `${num}%`;
};

const FontScale = Node.create({
  name: 'fontScale',
  group: 'inline',
  inline: true,
  content: 'inline*',

  addAttributes() {
    return {
      fontSize: {
        default: '100%',
        parseHTML: (element: HTMLElement) => {
          const attrScale = element.getAttribute('data-font-scale');
          if (attrScale) return normalizeFontScaleValue(attrScale) || '100%';
          const styleSize = element.style?.fontSize?.trim();
          if (styleSize && styleSize.endsWith('%')) {
            return normalizeFontScaleValue(styleSize) || '100%';
          }
          return '100%';
        },
        renderHTML: (attributes: Record<string, any>) => {
          const val = attributes.fontSize || '100%';
          return {
            'data-font-scale': val,
            style: `font-size: ${val}; line-height: 1.2;`,
          };
        },
      },
    };
  },

  parseHTML() {
    return [
      { tag: 'span[data-font-scale]' },
      {
        tag: 'span[style]',
        getAttrs: (node) => {
          const element = node as HTMLElement;
          const styleSize = element.style?.fontSize?.trim();
          return styleSize && styleSize.endsWith('%') ? null : false;
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0];
  },
});

interface RichTextEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialValue: string;
  title?: string;
  onSave: (htmlContent: string) => void;
  availableObjects?: SearchableObject[];
}

export const RichTextEditorModal: React.FC<RichTextEditorModalProps> = ({
  isOpen,
  onClose,
  initialValue,
  title = 'Tekst en Illustraties Bewerken',
  onSave,
  availableObjects = [],
}) => {
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [showTableDialog, setShowTableDialog] = useState(false);
  const [tableCols, setTableCols] = useState<number>(3);
  const [isMaximized, setIsMaximized] = useState(false);
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [editingImageData, setEditingImageData] = useState<ImageModalData | null>(null);

  const [isDrawingModalOpen, setIsDrawingModalOpen] = useState(false);
  const [currentDrawingSvg, setCurrentDrawingSvg] = useState<string>('');
  const [isEditingNode, setIsEditingNode] = useState(false);

  const [isInTable, setIsInTable] = useState(false);
  const [tableWidth, setTableWidth] = useState<string>('100%');
  const [tableTextFlow, setTableTextFlow] = useState<'wrap' | 'below'>('below');
  const [tableFirstColWidth, setTableFirstColWidth] = useState<string>('auto');
  const [tableCaption, setTableCaption] = useState<string>('');
  const [columnAlign, setColumnAlign] = useState<'left' | 'center' | 'right'>('left');

  const [showFontSizeDialog, setShowFontSizeDialog] = useState(false);
  const [fontScaleInput, setFontScaleInput] = useState<string>('120');


  const applyFontScalePercentage = (rawValue: string) => {
    if (!editor) return;
    const normalized = normalizeFontScaleValue(rawValue);
    if (!normalized) return;

    const { state, view } = editor;
    const { from, to, empty } = state.selection;
    const nodeType = state.schema.nodes.fontScale;
    if (!nodeType || empty) return;

    const selectedFragment = state.doc.slice(from, to).content;
    const wrappedNode = nodeType.create({ fontSize: normalized }, selectedFragment);

    const tr = state.tr.replaceWith(from, to, wrappedNode);
    view.dispatch(tr);
    editor.commands.focus();
    setShowFontSizeDialog(false);
  };
interface FontScaleTarget {
  pos: number;
  node: any;
}

const handleResetFontScaleToStandard = () => {
  if (!editor) return;
  const { state, view } = editor;
  const { from, to, empty } = state.selection;
  const nodeType = state.schema.nodes.fontScale;
  if (!nodeType || empty) {
    setShowFontSizeDialog(false);
    return;
  }

  const tr = state.tr;
  let rangeEnd = to;
  let changed = true;

  // Herhaal tot er in het bereik geen fontScale-nodes meer over zijn
  while (changed) {
    changed = false;
    let foundTarget: FontScaleTarget | null = null;

    tr.doc.nodesBetween(from, rangeEnd, (node, pos) => {
      if (!foundTarget && node.type === nodeType) {
        foundTarget = { pos, node };
        return false;
      }
      return true;
    });

    if (foundTarget) {
      const target: FontScaleTarget = foundTarget;
      const removedSize: number = target.node.nodeSize - target.node.content.size;
      tr.replaceWith(target.pos, target.pos + target.node.nodeSize, target.node.content);
      rangeEnd = Math.max(from, rangeEnd - removedSize);
      changed = true;
    }
  }

  if (tr.docChanged) {
    view.dispatch(tr);
  }
  editor.commands.focus();
  setShowFontSizeDialog(false);
};
  const handleFontSizeSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = fontScaleInput.trim().toLowerCase();
    if (trimmed === 'standaard' || trimmed === 'reset' || trimmed === '100' || trimmed === '100%') {
      if (trimmed === 'standaard' || trimmed === 'reset') {
        handleResetFontScaleToStandard();
        return;
      }
    }
    applyFontScalePercentage(fontScaleInput);
  };

  const handleOpenAddImage = () => {
    setEditingImageData(null);
    setIsImageModalOpen(true);
  };
  const [editingDrawingData, setEditingDrawingData] = useState<{
    width: string;
    layout: 'center' | 'inline-left' | 'inline-right';
    textFlow: 'no-wrap' | 'wrap';
    caption: string;
    bgColor: string;
    hasBorder: boolean;
    borderColor: string;
    borderWidth: string;
  } | null>(null);

  const handleEditorDoubleClick = (event: React.MouseEvent) => {
    if (!editor) return;

    const target = event.target as HTMLElement;
    const drawingWrapper = target.closest('.react-renderer.node-drawing, figure.drawing-wrapper') as HTMLElement;

    if (drawingWrapper) {
      const svgElem = drawingWrapper.querySelector('svg');
      const svgContent = svgElem ? svgElem.outerHTML : currentDrawingSvg;

      // Lees de actuele attributen uit de opgeslagen figuur/wrapper in Tiptap
      const width = drawingWrapper.getAttribute('data-width') || '100%';
      const layout = (drawingWrapper.getAttribute('data-layout') as any) || 'center';
      const textFlow = (drawingWrapper.getAttribute('data-text-flow') as any) || 'no-wrap';
      const caption = drawingWrapper.getAttribute('data-caption') || '';
      const bgColor = drawingWrapper.getAttribute('data-bg-color') || '#ffffff';
      const hasBorder = drawingWrapper.getAttribute('data-has-border') === 'true';
      const borderColor = drawingWrapper.getAttribute('data-border-color') || '#cbd5e1';
      const borderWidth = drawingWrapper.getAttribute('data-border-width') || '1px';

      setCurrentDrawingSvg(svgContent);
      setEditingDrawingData({
        width,
        layout,
        textFlow,
        caption,
        bgColor,
        hasBorder,
        borderColor,
        borderWidth
      });
      setIsEditingNode(true);
      setIsDrawingModalOpen(true);
      return;
    }

    const element = target.closest('figure, img') as HTMLElement;
    if (element) {
      const imgElement = element.tagName === 'FIGURE' ? element.querySelector('img') : element;

      const width = element.getAttribute('data-width') || '50%';
      const textFlow = element.getAttribute('data-text-flow') || 'wrap';
      const layout = (element.getAttribute('data-layout') as any) || 'inline-left';
      const caption = element.getAttribute('data-caption') || imgElement?.getAttribute('alt') || '';
      const mediaId = element.getAttribute('data-media-id') || imgElement?.getAttribute('data-media-id') || '';

      setEditingImageData({ mediaId, layout, caption, width, textFlow });
      setIsImageModalOpen(true);
    }
  };

  const cleanHtmlForSave = (htmlContent: string): string => {
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    const images = doc.querySelectorAll('img[data-media-id]');

    for (const img of Array.from(images)) {
      const mediaId = img.getAttribute('data-media-id');
      if (mediaId) {
        img.setAttribute('src', `media://${mediaId}`);
      }
    }

    return doc.body.innerHTML;
  };

  const handleSaveImageModal = async (data: ImageModalData) => {
    if (editor) {
      let finalSrc = `media://${data.mediaId}`;
      try {
        const filePath = await GetPhotoFilePath(data.mediaId);
        if (filePath) {
          finalSrc = `${filePath.replace(/\\/g, '/')}`;
        }
      } catch (err) {
        console.error("Kon afbeeldingspad niet ophalen:", err);
      }

      if (editingImageData) {
        editor
          .chain()
          .focus()
          .updateAttributes('image', {
            src: finalSrc,
            'data-media-id': data.mediaId,
            'data-layout': data.layout,
            'data-width': data.width,
            'data-text-flow': data.textFlow,
            'data-caption': data.caption,
          })
          .run();
      } else {
        editor
          .chain()
          .focus()
          .setImage({
            src: finalSrc,
            'data-media-id': data.mediaId,
            'data-layout': data.layout,
            'data-width': data.width,
            'data-text-flow': data.textFlow,
            'data-caption': data.caption,
          } as any)
          .run();
      }
    }
    setEditingImageData(null);
    setIsImageModalOpen(false);
  };

  const handleInsertTable = () => {
    if (!editor) return;
    const cols = Math.max(1, Math.min(12, Number(tableCols) || 3));

    editor
      .chain()
      .focus()
      .insertTable({ rows: 3, cols, withHeaderRow: true })
      .run();

    setShowTableDialog(false);
  };
  const handleChangeFirstColWidth = (newColWidth: string) => {
    if (!editor) return;

    editor
      .chain()
      .focus()
      .updateAttributes('table', {
        'data-first-col-width': newColWidth,
      })
      .run();

    syncActiveTableDomAttrs(tableWidth, tableTextFlow, newColWidth, tableCaption);
    setTableFirstColWidth(newColWidth);
  };
  const handleChangeColumnAlign = (newAlign: 'left' | 'center' | 'right') => {
    if (!editor) return;
    const colInfo = getActiveColumnIndexAndAlign();
    if (!colInfo) return;

    const { $from } = editor.state.selection;
    for (let depth = $from.depth; depth > 0; depth--) {
      if ($from.node(depth).type.name === 'table') {
        const tablePos = $from.before(depth);
        const tableNode = $from.node(depth);
        const { tr } = editor.state;

        tableNode.forEach((rowNode, rowOffset) => {
          let currentCol = 0;
          rowNode.forEach((cellNode, cellOffset) => {
            const span = cellNode.attrs.colspan || 1;
            if (colInfo.colIndex >= currentCol && colInfo.colIndex < currentCol + span) {
              const cellPos = tablePos + 1 + rowOffset + 1 + cellOffset;
              tr.setNodeMarkup(cellPos, undefined, {
                ...cellNode.attrs,
                'data-align': newAlign,
              });
            }
            currentCol += span;
          });
        });

        editor.view.dispatch(tr);
        editor.commands.focus();
        setColumnAlign(newAlign);
        break;
      }
    }
  };

  const handleChangeTableCaption = (newCaption: string) => {
    setTableCaption(newCaption);
    if (!editor) return;

    editor
      .chain()
      .updateAttributes('table', {
        'data-caption': newCaption,
      })
      .run();

    syncActiveTableDomAttrs(tableWidth, tableTextFlow, tableFirstColWidth, newCaption);
  };

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        codeBlock: false,
        paragraph: false, // Schakel de standaard paragraaf uit zodat wij onze CustomParagraph kunnen gebruiken
      }),
      CustomParagraph, // Voeg de aangepaste paragraaf toe die classes toestaat
      CustomImage.configure({
        inline: false,
        allowBase64: true,
      }),
      CustomDrawing,
      CustomLink.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'report-internal-link',
        },
      }),
      CustomTable.configure({
        resizable: false,
      }),
      TableRow,
      CustomTableHeader,
      CustomTableCell,
      Highlight.configure({ multicolor: true }),
      TextStyle,
      Color,
      CodeBlock.configure({
        HTMLAttributes: { class: 'report-code-block' },
      }),
      FontScale,
    ],
    content: initialValue,
    editorProps: {
      attributes: {
        class: 'prose focus:outline-none max-w-none',
      },
      handleDOMEvents: {
        dblclick: (_view, event) => {
          handleEditorDoubleClick(event as unknown as React.MouseEvent);
          return false;
        },
      },
    },
  });

  useEffect(() => {
    let isMounted = true;
    async function loadContent() {
      const resolvedHtml = await resolveMediaHtml(initialValue);
      if (isMounted && editor) {
        editor.commands.setContent(resolvedHtml);
      }
    }
    loadContent();
    return () => { isMounted = false; };
  }, [initialValue, editor]);

  useEffect(() => {
    if (editor && isOpen) {
      editor.commands.setContent(initialValue || '<p></p>');
    }
  }, [initialValue, isOpen, editor]);
  const getActiveColumnIndexAndAlign = (): { colIndex: number; align: 'left' | 'center' | 'right' } | null => {
    if (!editor) return null;
    const { $from } = editor.state.selection;

    for (let depth = $from.depth; depth > 0; depth--) {
      const node = $from.node(depth);
      if (node.type.name === 'tableCell' || node.type.name === 'tableHeader') {
        const rowDepth = depth - 1;
        const rowNode = $from.node(rowDepth);
        const cellPosInRow = $from.index(rowDepth);

        let colIndex = 0;
        for (let i = 0; i < cellPosInRow; i++) {
          const sibling = rowNode.child(i);
          colIndex += sibling.attrs.colspan || 1;
        }

        const rawAlign = node.attrs['data-align'];
        const align: 'left' | 'center' | 'right' =
          rawAlign === 'center' || rawAlign === 'right' ? rawAlign : 'left';

        return { colIndex, align };
      }
    }
    return null;
  };
  useEffect(() => {
    if (!editor) return;

    const syncTableState = () => {
      const inTable = editor.isActive('table');
      setIsInTable(inTable);

      if (inTable) {
        const attrs = editor.getAttributes('table');
        setTableWidth(attrs['data-width'] || '100%');
        setTableTextFlow(attrs['data-text-flow'] === 'wrap' ? 'wrap' : 'below');
        setTableFirstColWidth(attrs['data-first-col-width'] || 'auto');
        setTableCaption(attrs['data-caption'] || '');

        const colInfo = getActiveColumnIndexAndAlign();
        if (colInfo) {
          setColumnAlign(colInfo.align);
        }
      }
    };

    syncTableState();
    editor.on('selectionUpdate', syncTableState);
    editor.on('transaction', syncTableState);

    return () => {
      editor.off('selectionUpdate', syncTableState);
      editor.off('transaction', syncTableState);
    };
  }, [editor]);
  if (!isOpen) return null;

  const handleSave = () => {
    if (editor) {
      const rawHtml = editor.getHTML();
      const cleanHtml = cleanHtmlForSave(rawHtml);
      onSave(cleanHtml);
      onClose();
    }
  };

  const handleInsertObjectLink = (targetObject: SearchableObject) => {
    if (!editor) return;

    const anchorHref = `#node-${targetObject.id}`;
    const { from, to } = editor.state.selection;
    const hasSelection = from !== to;

    if (hasSelection) {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink({
          href: anchorHref,
          // @ts-ignore custom attribute
          'data-object-id': targetObject.id,
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: targetObject.label,
          marks: [
            {
              type: 'link',
              attrs: {
                href: anchorHref,
                'data-object-id': targetObject.id,
                class: 'report-internal-link',
              },
            },
          ],
        })
        .run();
    }

    setShowLinkDialog(false);
  };

  const handleRemoveLink = () => {
    if (editor) {
      editor.chain().focus().unsetLink().run();
    }
  };
  const syncActiveTableDomAttrs = (
    width: string,
    textFlow: 'wrap' | 'below',
    firstColWidth: string,
    caption: string
  ) => {
    if (!editor) return;
    const { $from } = editor.state.selection;
    for (let depth = $from.depth; depth > 0; depth--) {
      const node = $from.node(depth);
      if (node.type.name === 'table') {
        const domNode = editor.view.nodeDOM($from.before(depth)) as HTMLElement | null;
        const tableEl = domNode?.tagName === 'TABLE' ? domNode : domNode?.querySelector('table');
        if (tableEl) {
          tableEl.setAttribute('data-width', width);
          tableEl.setAttribute('data-text-flow', textFlow);
          tableEl.setAttribute('data-first-col-width', firstColWidth);
          tableEl.setAttribute('data-caption', caption);
        }
        break;
      }
    }
  };
  const handleChangeTableWidth = (newWidth: string) => {
    if (!editor) return;
    const nextFlow: 'wrap' | 'below' = newWidth === '100%' ? 'below' : tableTextFlow;

    editor
      .chain()
      .focus()
      .updateAttributes('table', {
        'data-width': newWidth,
        'data-text-flow': nextFlow,
      })
      .run();
    syncActiveTableDomAttrs(newWidth, nextFlow, tableFirstColWidth, tableCaption);

    setTableWidth(newWidth);
    setTableTextFlow(nextFlow);
  };

  const handleChangeTableTextFlow = (newFlow: 'wrap' | 'below') => {
    if (!editor) return;
    const nextWidth = newFlow === 'wrap' && tableWidth === '100%' ? '50%' : tableWidth;

    editor
      .chain()
      .focus()
      .updateAttributes('table', {
        'data-width': nextWidth,
        'data-text-flow': newFlow,
      })
      .run();
    syncActiveTableDomAttrs(nextWidth, newFlow, tableFirstColWidth, tableCaption);

    setTableWidth(nextWidth);
    setTableTextFlow(newFlow);
  };

  const buttonStyle = (isActive: boolean) => ({
    padding: '6px 10px',
    borderRadius: '4px',
    border: '1px solid ' + (isActive ? '#007acc' : '#cbd5e1'),
    background: isActive ? '#e0f2fe' : '#ffffff',
    color: isActive ? '#0284c7' : '#334155',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  });

  const handleCloseWithConfirm = () => {
    if (editor && editor.getHTML() !== (initialValue || '<p></p>')) {
      if (window.confirm('Er zijn niet-opgeslagen wijzigingen. Wilt u deze opslaan?')) {
        handleSave();
        return;
      }
    }
    onClose();
  };

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: isMaximized ? '0' : '16px', zIndex: 9999
    }}>
      <div style={{
        background: '#ffffff',
        border: isMaximized ? 'none' : '1px solid #cbd5e1',
        borderRadius: isMaximized ? '0' : '8px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        width: isMaximized ? '100vw' : '850px',
        height: isMaximized ? '100vh' : '80vh',
        minWidth: '450px', minHeight: '350px',
        resize: isMaximized ? 'none' : 'both',
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        color: '#1e293b', fontFamily: 'sans-serif'
      }}>

        {/* Header */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '12px 16px', borderBottom: '1px solid #e2e8f0', background: '#f8fafc',
          userSelect: 'none'
        }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 600, color: '#0f172a' }}>{title}</h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button onClick={() => setIsMaximized(!isMaximized)} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px' }}>
              {isMaximized ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
            </button>
            <button onClick={handleCloseWithConfirm} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        {editor && (
          <div style={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px',
            padding: '8px 12px', background: '#f1f5f9', borderBottom: '1px solid #e2e8f0'
          }}>
            <button onClick={() => editor.chain().focus().toggleBold().run()} style={buttonStyle(editor.isActive('bold'))} title="Vetgedrukt"><Bold size={16} /></button>
            <button onClick={() => editor.chain().focus().toggleItalic().run()} style={buttonStyle(editor.isActive('italic'))} title="Cursief"><Italic size={16} /></button>

            <div style={{ width: '1px', height: '20px', background: '#cbd5e1', margin: '0 4px' }} />

            <button onClick={() => editor.chain().focus().toggleHighlight({ color: '#fef08a' }).run()} style={buttonStyle(editor.isActive('highlight', { color: '#fef08a' }))} title="Geel markeren"><Highlighter size={16} color="#d97706" /></button>
            <button onClick={() => editor.chain().focus().toggleHighlight({ color: '#bbf7d0' }).run()} style={buttonStyle(editor.isActive('highlight', { color: '#bbf7d0' }))} title="Groen markeren"><Highlighter size={16} color="#16a34a" /></button>
            <button onClick={() => editor.chain().focus().setColor('#dc2626').run()} style={buttonStyle(editor.isActive('textStyle', { color: '#dc2626' }))} title="Rode tekst"><Palette size={16} color="#dc2626" /></button>
            <button onClick={() => editor.chain().focus().unsetColor().unsetHighlight().run()} style={buttonStyle(false)} title="Opmaak wissen"><span style={{ fontSize: '0.75rem', fontWeight: 'bold' }}>Clear</span></button>

            <div style={{ width: '1px', height: '20px', background: '#cbd5e1', margin: '0 4px' }} />

            <button onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()} style={buttonStyle(editor.isActive('heading', { level: 1 }))} title="Kop 1"><Heading1 size={16} /></button>
            <button onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} style={buttonStyle(editor.isActive('heading', { level: 2 }))} title="Kop 2"><Heading2 size={16} /></button>

            <div style={{ width: '1px', height: '20px', background: '#cbd5e1', margin: '0 4px' }} />

            <button
              type="button"
              onClick={() => {
                setShowFontSizeDialog(!showFontSizeDialog);
                setShowLinkDialog(false);
                setShowTableDialog(false);
              }}
              style={buttonStyle(editor.isActive('fontScale') || showFontSizeDialog)}
              title="Lettergrootte relatief aanpassen (%)"
            >
              <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>A% Lettergrootte</span>
            </button>

            <button onClick={() => editor.chain().focus().toggleBulletList().run()} style={buttonStyle(editor.isActive('bulletList'))} title="Opsomming"><List size={16} /></button>
            <button onClick={() => editor.chain().focus().toggleOrderedList().run()} style={buttonStyle(editor.isActive('orderedList'))} title="Genummerde lijst"><ListOrdered size={16} /></button>
            <button onClick={() => editor.chain().focus().toggleBlockquote().run()} style={buttonStyle(editor.isActive('blockquote'))} title="Citaat"><Quote size={16} /></button>
            <button onClick={() => editor.chain().focus().toggleCodeBlock().run()} style={buttonStyle(editor.isActive('codeBlock'))} title="Codeblok"><Code size={16} /></button>

            <div style={{ width: '1px', height: '20px', background: '#cbd5e1', margin: '0 4px' }} />

            <button
              onClick={() => {
                setShowLinkDialog(!showLinkDialog);
                setShowTableDialog(false);
              }}
              style={buttonStyle(editor.isActive('link'))}
              title="Link naar ander Object toevoegen"
            >
              <LinkIcon size={16} />
            </button>

            {editor.isActive('link') && (
              <button
                onClick={handleRemoveLink}
                style={buttonStyle(false)}
                title="Link verwijderen"
              >
                <Unlink size={16} color="#dc2626" />
              </button>
            )}

            <div style={{ width: '1px', height: '20px', background: '#cbd5e1', margin: '0 4px' }} />

            <button
              type="button"
              onClick={handleOpenAddImage}
              title="Foto-object invoegen"
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px',
                background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px',
                color: '#0284c7', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500
              }}
            >
              🖼️ Foto invoegen
            </button>
            <button
              type="button"
              onClick={() => {
                const defaultSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="350" viewBox="0 0 500 350"><rect width="100%" height="100%" fill="#e2e8f0"/><rect x="50" y="50" width="150" height="100" fill="#3b82f6" rx="4"/></svg>`;
                setCurrentDrawingSvg(defaultSvg);
                setIsEditingNode(false);
                setIsDrawingModalOpen(true);
              }}
              title="Tekening invoegen"
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px',
                background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px',
                color: '#0284c7', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500
              }}
            >
              📐 Tekening invoegen
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTableDialog(!showTableDialog);
                setShowLinkDialog(false);
              }}
              title="Tabel invoegen"
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px',
                background: showTableDialog ? '#e0f2fe' : '#ffffff',
                border: '1px solid #cbd5e1', borderRadius: '4px',
                color: '#0284c7', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500
              }}
            >
              <TableIcon size={15} />
              <span>Tabel invoegen</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (editor) {
                  editor
                    .chain()
                    .focus()
                    .insertContent('<p class="clear-float"><br/></p>')
                    .run();
                }
              }}
              title="Start een nieuwe alinea onder een zwevende afbeelding/tekening (opheffen float)"
              style={{
                display: 'flex', alignItems: 'center', gap: '4px', padding: '6px 10px',
                background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px',
                color: '#334155', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 500
              }}
            >
              ¶ Nieuwe alinea
            </button>
          </div>
        )}

        {/* Popover voor Tabel invoegen (Fase 1: alleen aantal kolommen) */}
        {showTableDialog && (
          <div style={{
            padding: '10px 12px',
            background: '#f1f5f9',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontSize: '0.85rem'
          }}>
            <label htmlFor="table-col-count" style={{ fontWeight: 600, color: '#334155' }}>
              Aantal kolommen:
            </label>
            <input
              id="table-col-count"
              type="number"
              min={1}
              max={12}
              value={tableCols}
              onChange={(e) => setTableCols(Number(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleInsertTable();
                }
              }}
              style={{
                width: '70px',
                padding: '4px 8px',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                background: '#ffffff',
                color: '#0f172a'
              }}
            />
            <button
              type="button"
              onClick={handleInsertTable}
              style={{
                padding: '5px 12px',
                background: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              Invoegen
            </button>
            <button
              type="button"
              onClick={() => setShowTableDialog(false)}
              style={{
                padding: '5px 10px',
                background: '#e2e8f0',
                color: '#334155',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Annuleren
            </button>
          </div>
        )}

        {/* Contextuele Tabel Werkbalk (alleen zichtbaar wanneer cursor in een tabel staat) */}
        {editor && isInTable && (
          <div style={{
            padding: '6px 12px',
            background: '#e0f2fe',
            borderBottom: '1px solid #bae6fd',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.8rem',
            color: '#0369a1'
          }}>
            <span style={{ fontWeight: 600, marginRight: '4px' }}>Tabel:</span>

            <button
              type="button"
              onClick={() => editor.chain().focus().addRowBefore().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #7dd3fc', borderRadius: '4px', cursor: 'pointer', color: '#0369a1' }}
              title="Rij erboven toevoegen"
            >
              + Rij boven
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().addRowAfter().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #7dd3fc', borderRadius: '4px', cursor: 'pointer', color: '#0369a1' }}
              title="Rij eronder toevoegen"
            >
              + Rij onder
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteRow().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', color: '#dc2626' }}
              title="Huidige rij verwijderen"
            >
              − Rij
            </button>

            <div style={{ width: '1px', height: '16px', background: '#7dd3fc', margin: '0 2px' }} />

            <button
              type="button"
              onClick={() => editor.chain().focus().addColumnBefore().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #7dd3fc', borderRadius: '4px', cursor: 'pointer', color: '#0369a1' }}
              title="Kolom links toevoegen"
            >
              + Kolom links
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().addColumnAfter().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #7dd3fc', borderRadius: '4px', cursor: 'pointer', color: '#0369a1' }}
              title="Kolom rechts toevoegen"
            >
              + Kolom rechts
            </button>
            <button
              type="button"
              onClick={() => editor.chain().focus().deleteColumn().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #fca5a5', borderRadius: '4px', cursor: 'pointer', color: '#dc2626' }}
              title="Huidige kolom verwijderen"
            >
              − Kolom
            </button>

            <div style={{ width: '1px', height: '16px', background: '#7dd3fc', margin: '0 2px' }} />

            <button
              type="button"
              onClick={() => editor.chain().focus().toggleHeaderRow().run()}
              style={{ padding: '3px 8px', background: '#ffffff', border: '1px solid #7dd3fc', borderRadius: '4px', cursor: 'pointer', color: '#0369a1' }}
              title="Koprij aan/uit zetten"
            >
              Koprij aan/uit
            </button>

            <div style={{ width: '1px', height: '16px', background: '#7dd3fc', margin: '0 2px' }} />

            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
              <span>Breedte:</span>
              <select
                value={tableWidth}
                onChange={(e) => handleChangeTableWidth(e.target.value)}
                style={{
                  padding: '2px 6px',
                  background: '#ffffff',
                  border: '1px solid #7dd3fc',
                  borderRadius: '4px',
                  color: '#0369a1',
                  fontSize: '0.8rem',
                  cursor: 'pointer'
                }}
              >
                <option value="25%">25%</option>
                <option value="33%">33%</option>
                <option value="50%">50%</option>
                <option value="75%">75%</option>
                <option value="100%">100%</option>
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
              <span>1e kolom:</span>
              <select
                value={tableFirstColWidth}
                onChange={(e) => handleChangeFirstColWidth(e.target.value)}
                style={{
                  padding: '2px 6px',
                  background: '#ffffff',
                  border: '1px solid #7dd3fc',
                  borderRadius: '4px',
                  color: '#0369a1',
                  fontSize: '0.8rem',
                  cursor: 'pointer'
                }}
              >
                <option value="auto">Gelijk</option>
                <option value="6%">6%</option>
                <option value="8%">8%</option>
                <option value="10%">10%</option>
                <option value="12%">12%</option>
                <option value="15%">15%</option>
                <option value="20%">20%</option>
              </select>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
              <span>Kolom-uitlijning:</span>
              <select
                value={columnAlign}
                onChange={(e) => handleChangeColumnAlign(e.target.value as 'left' | 'center' | 'right')}
                style={{
                  padding: '2px 6px',
                  background: '#ffffff',
                  border: '1px solid #7dd3fc',
                  borderRadius: '4px',
                  color: '#0369a1',
                  fontSize: '0.8rem',
                  cursor: 'pointer'
                }}
              >
                <option value="left">Links</option>
                <option value="center">Midden</option>
                <option value="right">Rechts</option>
              </select>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
              <span>Bijschrift:</span>
              <input
                type="text"
                value={tableCaption}
                onChange={(e) => handleChangeTableCaption(e.target.value)}
                placeholder="Bijv. Tabel 1 — Overzicht..."
                style={{
                  width: '175px',
                  padding: '2px 6px',
                  background: '#ffffff',
                  border: '1px solid #7dd3fc',
                  borderRadius: '4px',
                  color: '#0f172a',
                  fontSize: '0.8rem'
                }}
              />
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 500 }}>
              <span>Tekststroom:</span>
              <select
                value={tableTextFlow}
                disabled={tableWidth === '100%'}
                onChange={(e) => handleChangeTableTextFlow(e.target.value as 'wrap' | 'below')}
                style={{
                  padding: '2px 6px',
                  background: tableWidth === '100%' ? '#f1f5f9' : '#ffffff',
                  border: '1px solid #7dd3fc',
                  borderRadius: '4px',
                  color: tableWidth === '100%' ? '#64748b' : '#0369a1',
                  fontSize: '0.8rem',
                  cursor: tableWidth === '100%' ? 'not-allowed' : 'pointer'
                }}
              >
                <option value="below">Below (eigen blok)</option>
                <option value="wrap">Wrap (tekst ernaast)</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => {
                if (window.confirm('Weet u zeker dat u de hele tabel wilt verwijderen?')) {
                  editor.chain().focus().deleteTable().run();
                }
              }}
              style={{
                marginLeft: 'auto',
                display: 'flex', alignItems: 'center', gap: '4px',
                padding: '3px 8px', background: '#fee2e2', border: '1px solid #fca5a5',
                borderRadius: '4px', cursor: 'pointer', color: '#b91c1c', fontWeight: 500
              }}
              title="Hele tabel verwijderen"
            >
              <Trash2 size={13} />
              <span>Tabel verwijderen</span>
            </button>
          </div>
        )}

        {/* Popover met geavanceerde NodeSearchSelector voor Interne Links */}
        {showLinkDialog && (
          <div className="p-3 bg-slate-100 border-b border-slate-200 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-slate-700">
                Selecteer doel-object voor de link:
              </label>
              <button
                onClick={() => setShowLinkDialog(false)}
                className="px-2 py-1 bg-slate-300 text-slate-700 rounded text-xs font-medium hover:bg-slate-400"
              >
                Annuleren
              </button>
            </div>

            <div className="flex items-center gap-2">
              <NodeSearchSelector
                items={availableObjects}
                selectedId={null}
                onSelect={(selectedObject) => {
                  handleInsertObjectLink(selectedObject);
                }}
                placeholder="Zoek op label... (bijv. Organisatie##foto)"
              />
            </div>
          </div>
        )}

        {showFontSizeDialog && (
          <form
            onSubmit={handleFontSizeSubmit}
            style={{
              padding: '10px 12px',
              background: '#f1f5f9',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.85rem'
            }}
          >
            <label htmlFor="font-scale-input" style={{ fontWeight: 600, color: '#334155' }}>
              Percentage (bijv. 150 of 85) of &quot;standaard&quot;:
            </label>
            <input
              id="font-scale-input"
              type="text"
              autoFocus
              value={fontScaleInput}
              onChange={(e) => setFontScaleInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault();
                  setShowFontSizeDialog(false);
                }
              }}
              placeholder="Bijv. 150 of standaard"
              style={{
                width: '150px',
                padding: '4px 8px',
                border: '1px solid #cbd5e1',
                borderRadius: '4px',
                background: '#ffffff',
                color: '#0f172a'
              }}
            />
            <button
              type="submit"
              style={{
                padding: '5px 12px',
                background: '#0284c7',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              Toepassen
            </button>
            <button
              type="button"
              onClick={handleResetFontScaleToStandard}
              style={{
                padding: '5px 10px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                color: '#334155',
                borderRadius: '4px',
                cursor: 'pointer',
                fontWeight: 500
              }}
            >
              Standaard
            </button>
            <button
              type="button"
              onClick={() => setShowFontSizeDialog(false)}
              style={{
                padding: '5px 10px',
                background: '#e2e8f0',
                color: '#334155',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Sluiten
            </button>
          </form>
        )}

        {/* Editor gebied */}
        <div style={{ flex: 1, overflowY: 'auto', background: '#ffffff', padding: '16px', color: '#1e293b' }}>
          <EditorContent editor={editor} style={{ height: '100%' }} />
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', padding: '12px 20px', borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
          <button onClick={handleCloseWithConfirm} style={{ padding: '6px 12px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '4px', color: '#334155', cursor: 'pointer', fontSize: '0.85rem' }}>Annuleren</button>
          <button onClick={handleSave} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', background: '#007acc', color: '#ffffff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 500, fontSize: '0.85rem' }}>
            <Save size={16} />
            Opslaan
          </button>
        </div>

        <ImageModal
          isOpen={isImageModalOpen}
          initialData={editingImageData}
          onClose={() => setIsImageModalOpen(false)}
          onSave={handleSaveImageModal}
        />

        {/* Tekening Bewerk Modal (In-Memory Inline SVG Flow) */}
        <DrawingModal
          isOpen={isDrawingModalOpen}
          initialSvgContent={currentDrawingSvg}
          initialLabel=""
          initialWidth={editingDrawingData?.width || '100%'}
          initialLayout={editingDrawingData?.layout || 'center'}
          initialTextFlow={editingDrawingData?.textFlow || 'no-wrap'}
          initialCaption={editingDrawingData?.caption || ''}
          initialBgColor={editingDrawingData?.bgColor || '#ffffff'}
          initialHasBorder={editingDrawingData?.hasBorder || false}
          initialBorderColor={editingDrawingData?.borderColor || '#cbd5e1'}
          initialBorderWidth={editingDrawingData?.borderWidth || '1px'}
          availableObjects={availableObjects}
          onClose={() => {
            setIsDrawingModalOpen(false);
            setIsEditingNode(false);
            setEditingDrawingData(null);
          }}
          onSave={(data: DrawingModalData) => {
            setIsDrawingModalOpen(false);

            setTimeout(() => {
              if (editor && data.svgContent) {
                editor.chain().focus();

                const drawingAttrs = {
                  'svg-content': data.svgContent,
                  'data-width': data.width,
                  'data-layout': data.layout,
                  'data-text-flow': data.textFlow,
                  'data-caption': data.caption,
                  'data-bg-color': data.backgroundColor,
                  'data-has-border': String(data.hasBorder),
                  'data-border-color': data.borderColor,
                  'data-border-width': data.borderWidth,
                };

                if (isEditingNode) {
                  editor.commands.updateAttributes('drawing', drawingAttrs);
                } else {
                  editor.commands.insertContent({
                    type: 'drawing',
                    attrs: drawingAttrs,
                  });
                }
              }
              setIsEditingNode(false);
              setEditingDrawingData(null);
            }, 50);
          }}
        />
      </div>
    </div>
  );
};