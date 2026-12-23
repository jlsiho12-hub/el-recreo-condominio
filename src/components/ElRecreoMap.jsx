import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { PROJECT_CONFIG } from '../data/projectConfig';

const PROJECT_COORDS = [-75.4262723, 10.321868];
const OPENFREEMAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

/**
 * Recolors OpenFreeMap Liberty vector layers to match El Recreo Condominio's official palette
 * (sand/travertine land, sage water & parks, golden olive & warm bronze roads, charcoal labels)
 * keeping minor roads clearly visible against the sand background.
 */
function applyBrandMapStyle(rawStyle) {
  const style = structuredClone(rawStyle);
  if (!Array.isArray(style.layers)) return style;

  style.layers = style.layers.map((layer) => {
    const id = (layer.id || '').toLowerCase();
    const paint = { ...(layer.paint || {}) };
    const layout = { ...(layer.layout || {}) };

    if (layer.type === 'background') {
      paint['background-color'] = '#F5F1E8';
    }

    if (id.includes('water') && layer.type === 'fill') {
      paint['fill-color'] = '#B6CEC5';
    } else if (id.includes('water') && layer.type === 'line') {
      paint['line-color'] = '#9BB9AE';
    }

    if (
      (id.includes('park') ||
        id.includes('grass') ||
        id.includes('wood') ||
        id.includes('forest') ||
        id.includes('landcover') ||
        id.includes('green')) &&
      layer.type === 'fill'
    ) {
      paint['fill-color'] = '#D4DFBF';
    }

    if (id.includes('building') && layer.type === 'fill') {
      paint['fill-color'] = '#E7E0CF';
      if (paint['fill-outline-color']) {
        paint['fill-outline-color'] = '#C6BD8F';
      }
    }

    if (
      (id.includes('highway') ||
        id.includes('road') ||
        id.includes('street') ||
        id.includes('bridge') ||
        id.includes('tunnel') ||
        id.includes('path')) &&
      layer.type === 'line'
    ) {
      const isMajor =
        id.includes('motorway') ||
        id.includes('trunk') ||
        id.includes('primary') ||
        id.includes('secondary') ||
        id.includes('major');
      const isCasing = id.includes('casing');

      if (isMajor && !isCasing) {
        paint['line-color'] = '#8D7946';
      } else if (isMajor && isCasing) {
        paint['line-color'] = '#7B5832';
      } else if (isCasing) {
        paint['line-color'] = '#B0A574';
      } else {
        paint['line-color'] = '#C6BD8F';
      }
    }

    if (layer.type === 'symbol' && layout['text-field']) {
      paint['text-color'] = id.includes('water') ? '#435C52' : '#241E17';
      paint['text-halo-color'] = '#F5F1E8';
      paint['text-halo-width'] = 1.6;
    }

    return { ...layer, paint, layout };
  });

  return style;
}

function buildPopupHtml() {
  return `
    <div style="width:270px; font-family:'Plus Jakarta Sans', system-ui, sans-serif;">
      <div style="position:relative; height:112px; overflow:hidden;">
        <img
          src="/images/render-porteria-principal-480.jpg"
          alt="${PROJECT_CONFIG.brand.name}"
          width="480"
          height="270"
          style="width:100%; height:100%; object-fit:cover; display:block;"
        />
        <div style="position:absolute; inset:0; background:linear-gradient(180deg, transparent 35%, rgba(24,20,15,0.82) 100%);"></div>
        <span style="position:absolute; bottom:10px; left:12px; right:12px; color:#ffffff; font-family:'Playfair Display', Georgia, serif; font-size:17px; font-weight:700; line-height:1.2;">
          ${PROJECT_CONFIG.brand.name}
        </span>
      </div>
      <div style="padding:12px 14px 14px; color:#241E17;">
        <p style="margin:0 0 6px; font-size:12px; line-height:1.45;">
          <strong style="color:#7B5832; text-transform:uppercase; font-size:10px; letter-spacing:0.1em; display:block;">Dirección</strong>
          ${PROJECT_CONFIG.contact.salesRoomAddress}
        </p>
        <p style="margin:0 0 10px; font-size:12px; line-height:1.45;">
          <strong style="color:#7B5832; text-transform:uppercase; font-size:10px; letter-spacing:0.1em; display:block;">Horario de Atención</strong>
          ${PROJECT_CONFIG.contact.schedule}
        </p>
        <a
          href="${PROJECT_CONFIG.contact.mapsUrl}"
          target="_blank"
          rel="noopener noreferrer"
          style="display:inline-flex; align-items:center; justify-content:center; width:100%; padding:8px 12px; border-radius:9999px; background:#241E17; color:#C6BD8F; font-size:12px; font-weight:600; text-decoration:none;"
        >
          Cómo llegar
        </a>
      </div>
    </div>
  `;
}

export default function ElRecreoMap() {
  const containerRef = useRef(null);
  const [hasDropped, setHasDropped] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let map;
    let cancelled = false;
    let intersectionObserver;
    let resizeObserver;

    async function initMap() {
      let style = OPENFREEMAP_STYLE_URL;
      try {
        const res = await fetch(OPENFREEMAP_STYLE_URL);
        if (res.ok) {
          const json = await res.json();
          style = applyBrandMapStyle(json);
        }
      } catch {
        // Fallback to direct OpenFreeMap URL if custom fetch fails
      }

      if (cancelled || !containerRef.current) return;

      map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: PROJECT_COORDS,
        zoom: 13.2,
        attributionControl: false,
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

      map.on('load', () => {
        map?.resize();
      });

      resizeObserver = new ResizeObserver(() => {
        map?.resize();
      });
      resizeObserver.observe(containerRef.current);

      const popup = new maplibregl.Popup({
        offset: [0, -78],
        closeButton: true,
        closeOnClick: false,
        className: 'el-recreo-popup',
        maxWidth: '290px',
      }).setHTML(buildPopupHtml());

      // Custom circular logo marker with bronze ring & pin tail
      const markerEl = document.createElement('button');
      markerEl.type = 'button';
      markerEl.setAttribute('aria-label', `Ver dirección y horario de ${PROJECT_CONFIG.brand.name}`);
      markerEl.style.cssText =
        'background:none; border:none; padding:0; cursor:pointer; display:flex; flex-direction:column; align-items:center; outline:none;';

      const inner = document.createElement('div');
      inner.style.cssText = 'display:flex; flex-direction:column; align-items:center;';
      inner.innerHTML = `
        <div style="width:68px; height:68px; border-radius:9999px; padding:3px; background:linear-gradient(135deg,#8D7946,#7B5832); box-shadow:0 12px 28px rgba(24,20,15,0.38);">
          <div style="width:100%; height:100%; border-radius:9999px; background:#FFFFFF; border:2px solid #FFFFFF; display:flex; align-items:center; justify-content:center; padding:6px; overflow:hidden;">
            <img
              src="/images/logo-el-recreo.png"
              alt="Logo ${PROJECT_CONFIG.brand.name}"
              width="52"
              height="34"
              style="width:100%; height:100%; object-fit:contain; display:block;"
            />
          </div>
        </div>
        <div style="width:0; height:0; border-left:8px solid transparent; border-right:8px solid transparent; border-top:11px solid #7B5832; margin-top:-2px;"></div>
      `;
      markerEl.appendChild(inner);

      const marker = new maplibregl.Marker({ element: markerEl, anchor: 'bottom' })
        .setLngLat(PROJECT_COORDS)
        .setPopup(popup)
        .addTo(map);

      intersectionObserver = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            inner.classList.add('el-recreo-marker-bounce');
            setHasDropped(true);
            intersectionObserver?.disconnect();
          }
        },
        { threshold: 0.2 }
      );
      intersectionObserver.observe(containerRef.current);

      markerEl.addEventListener('click', (e) => {
        e.stopPropagation();
        marker.togglePopup();
      });
    }

    initMap();

    return () => {
      cancelled = true;
      intersectionObserver?.disconnect();
      resizeObserver?.disconnect();
      map?.remove();
    };
  }, []);

  return (
    <div className="relative w-full h-[440px] sm:h-[520px] bg-sand-200 overflow-hidden border-t border-sand-300">
      <div
        ref={containerRef}
        className="w-full h-full font-sans"
        aria-label="Mapa interactivo de El Recreo Condominio en Turbaco, Vía a Turbana"
      />

      {/* Visible OpenStreetMap & OpenFreeMap Attribution */}
      <div className="absolute bottom-3 right-3 z-10 px-3 py-1.5 rounded-full bg-white/92 backdrop-blur-md border border-sand-300 text-[11px] text-palm-900/80 shadow-sm">
        ©{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-bronze-600 font-medium"
        >
          OpenStreetMap
        </a>{' '}
        contributors ·{' '}
        <a
          href="https://openfreemap.org/"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-bronze-600 font-medium"
        >
          OpenFreeMap
        </a>
      </div>

      {hasDropped && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 px-3.5 py-1.5 rounded-full bg-palm-900/85 text-beige-200 text-xs font-medium backdrop-blur-md border border-beige-300/25 shadow-md">
          Toca el marcador con el logo para ver dirección y horario
        </div>
      )}
    </div>
  );
}
