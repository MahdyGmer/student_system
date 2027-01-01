/**
 * Shared PDF helper utilities for oklch color conversion
 * used by html2canvas-based PDF generation.
 */

export const oklchToRgb = (oklchStr: string): string => {
    const match = oklchStr.match(/oklch\(([^)]+)\)/);
    if (!match) return 'rgb(0, 0, 0)';
    const parts = match[1].trim().split(/\s+(?:\/\s*)?/);
    if (parts.length < 3) return 'rgb(0, 0, 0)';

    const parseVal = (str: string) => {
        const isPercent = str.includes('%');
        const val = parseFloat(str.replace(/[^\d.-]/g, ''));
        if (isNaN(val)) return 0;
        return isPercent ? val / 100 : val;
    };

    const L = parseVal(parts[0]);
    const C = parseVal(parts[1]);
    const HVal = parts[2];
    let H = parseFloat(HVal.replace(/[^\d.-]/g, ''));
    if (isNaN(H)) H = 0;
    if (HVal.includes('rad')) {
        // keep as radians
    } else if (HVal.includes('grad')) {
        H = H * Math.PI / 200;
    } else if (HVal.includes('turn')) {
        H = H * 2 * Math.PI;
    } else {
        H = H * Math.PI / 180;
    }

    const alpha = parts[3] !== undefined ? parseVal(parts[3]) : 1;

    const a = C * Math.cos(H);
    const b = C * Math.sin(H);
    const l = L + 0.3963377774 * a + 0.2158037573 * b;
    const m = L - 0.1055613458 * a - 0.0638541728 * b;
    const s = L - 0.0894841775 * a - 1.2914855480 * b;
    const l3 = l * l * l;
    const m3 = m * m * m;
    const s3 = s * s * s;
    const r_l = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    const g_l = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    const b_l = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;
    const f = (x: number) => x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
    const rVal = Math.max(0, Math.min(255, Math.round(f(r_l) * 255)));
    const gVal = Math.max(0, Math.min(255, Math.round(f(g_l) * 255)));
    const bVal = Math.max(0, Math.min(255, Math.round(f(b_l) * 255)));
    return alpha === 1 ? `rgb(${rVal}, ${gVal}, ${bVal})` : `rgba(${rVal}, ${gVal}, ${bVal}, ${alpha})`;
};

export const replaceOklchInStr = (str: string): string => {
    return str.replace(/oklch\([^)]+\)/g, (match) => {
        try { return oklchToRgb(match); } catch { return 'rgb(0, 0, 0)'; }
    });
};

/**
 * Strips all oklch() colors from a cloned document.
 * Call this inside html2canvas's onclone callback.
 */
export const stripOklchFromDocument = (clonedDoc: Document): void => {
    // 1. Strip oklch from ALL stylesheets in the cloned document
    try {
        for (let i = 0; i < clonedDoc.styleSheets.length; i++) {
            const sheet = clonedDoc.styleSheets[i];
            try {
                const rules = sheet.cssRules || (sheet as any).rules;
                for (let j = 0; j < rules.length; j++) {
                    const rule = rules[j];
                    if (rule.cssText && rule.cssText.includes('oklch')) {
                        const newCssText = replaceOklchInStr(rule.cssText);
                        sheet.deleteRule(j);
                        sheet.insertRule(newCssText, j);
                    }
                }
            } catch (e) {
                // Cross-origin stylesheet — try via ownerNode
                const ownerNode = sheet.ownerNode as HTMLElement;
                if (ownerNode && ownerNode.tagName === 'STYLE') {
                    const text = ownerNode.textContent || '';
                    if (text.includes('oklch')) {
                        ownerNode.textContent = replaceOklchInStr(text);
                    }
                }
            }
        }
    } catch (e) { /* ignore */ }

    // 2. Also replace oklch in any inline <style> elements
    clonedDoc.querySelectorAll('style').forEach((styleEl) => {
        const text = styleEl.textContent || '';
        if (text.includes('oklch')) {
            styleEl.textContent = replaceOklchInStr(text);
        }
    });

    // 3. Inline computed styles on all elements 
    const colorProps = [
        'color', 'background-color', 'border-color',
        'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color',
        'outline-color', 'text-decoration-color', 'box-shadow', 'text-shadow',
    ];
    const allElements = clonedDoc.querySelectorAll('*');
    allElements.forEach((el) => {
        const htmlEl = el as HTMLElement;
        if (!htmlEl.style) return;
        const cs = (clonedDoc.defaultView || window).getComputedStyle(htmlEl);
        colorProps.forEach((prop) => {
            try {
                const val = cs.getPropertyValue(prop);
                if (val && val.includes('oklch')) {
                    htmlEl.style.setProperty(prop, replaceOklchInStr(val));
                }
            } catch { /* ignore */ }
        });
        // Also check inline style attribute
        const inlineStyle = htmlEl.getAttribute('style') || '';
        if (inlineStyle.includes('oklch')) {
            htmlEl.setAttribute('style', replaceOklchInStr(inlineStyle));
        }
    });
};
