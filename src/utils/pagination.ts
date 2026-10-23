import { BillItem } from '../types/index.ts';

export type DensityMode = 'spacious' | 'compact' | 'multipage';

export interface DensitySettings {
  mode: DensityMode;
  fontSizePt: number; // in pt
  rowPaddingPy: string; // Tailwind class
  rowHeightMm: number;
  maxItemsPerFirstPage: number;
  maxItemsPerSubsequentPage: number;
}

export interface BillPage {
  pageNumber: number;
  totalPages: number;
  items: BillItem[];
  startIndex: number; // 0-based index in bill
  isLastPage: boolean;
  showTotals: boolean;
}

/**
 * Returns density settings strictly following the user's specification:
 * - 1 to 6 items: Spacious (row height ~38px, font 10.5pt, totals immediately follow table)
 * - 7 to 15 items: Compact (row height ~26px, font 9.0pt, never below 8.5pt minimum)
 * - 16+ items: Multipage pagination (repeats header, never splits rows, totals with last page)
 */
export function getDensitySettings(itemCount: number): DensitySettings {
  if (itemCount <= 6) {
    return {
      mode: 'spacious',
      fontSizePt: 10.5,
      rowPaddingPy: 'py-2.5',
      rowHeightMm: 11,
      maxItemsPerFirstPage: 6,
      maxItemsPerSubsequentPage: 6,
    };
  }

  if (itemCount <= 15) {
    return {
      mode: 'compact',
      fontSizePt: 9.0, // Above 8.5pt stated minimum
      rowPaddingPy: 'py-1',
      rowHeightMm: 7.5,
      maxItemsPerFirstPage: 15,
      maxItemsPerSubsequentPage: 15,
    };
  }

  // Multipage (> 15 items)
  return {
    mode: 'multipage',
    fontSizePt: 9.0,
    rowPaddingPy: 'py-1',
    rowHeightMm: 7.5,
    maxItemsPerFirstPage: 14,
    maxItemsPerSubsequentPage: 12,
  };
}

/**
 * Paginates bill items into pages according to A4 printing constraints.
 * Guarantees:
 * 1. Totals block is kept together with signature block.
 * 2. Totals block is NEVER left alone on a page (requires at least 1-2 items on last page).
 * 3. Page numbering "Page X of Y" is calculated accurately.
 */
export function paginateBillItems(items: BillItem[]): BillPage[] {
  const count = items.length;

  // Single page scenarios (1 to 15 items)
  if (count <= 15) {
    return [
      {
        pageNumber: 1,
        totalPages: 1,
        items,
        startIndex: 0,
        isLastPage: true,
        showTotals: true,
      },
    ];
  }

  // Multi-page scenario (16+ items)
  // Page 1 has room for header + customer name + 14 rows.
  // Subsequent pages have room for table header + ~16 rows without totals, or ~10 rows WITH totals and signature.
  // Rule: Totals block must NEVER be alone on a page.
  const pages: BillPage[] = [];
  let remaining = [...items];
  let currentIndex = 0;

  const FIRST_PAGE_CAPACITY = 14;
  const SUBSEQUENT_PAGE_CAPACITY_NO_TOTALS = 16;
  const LAST_PAGE_MAX_WITH_TOTALS = 11;

  while (remaining.length > 0) {
    const isFirstPage = pages.length === 0;

    if (isFirstPage) {
      if (remaining.length <= FIRST_PAGE_CAPACITY) {
        // Fits entirely on first page
        pages.push({
          pageNumber: 1,
          totalPages: 1,
          items: remaining,
          startIndex: 0,
          isLastPage: true,
          showTotals: true,
        });
        break;
      }

      // Check if remainder would leave totals alone (0 items) or push just 1 item
      // We take FIRST_PAGE_CAPACITY items
      const sliceSize = FIRST_PAGE_CAPACITY;
      const pageItems = remaining.slice(0, sliceSize);
      remaining = remaining.slice(sliceSize);

      pages.push({
        pageNumber: 1,
        totalPages: 0, // Will be resolved at end
        items: pageItems,
        startIndex: currentIndex,
        isLastPage: false,
        showTotals: false,
      });
      currentIndex += sliceSize;
    } else {
      // Subsequent page
      if (remaining.length <= LAST_PAGE_MAX_WITH_TOTALS) {
        // This can be the final page with totals!
        pages.push({
          pageNumber: pages.length + 1,
          totalPages: 0,
          items: remaining,
          startIndex: currentIndex,
          isLastPage: true,
          showTotals: true,
        });
        break;
      } else {
        // More items remain than fit with totals
        // Check if taking SUBSEQUENT_PAGE_CAPACITY_NO_TOTALS leaves 0 items for final page
        let sliceSize = SUBSEQUENT_PAGE_CAPACITY_NO_TOTALS;
        if (remaining.length - sliceSize === 0) {
          // Leave at least 2 items for final page so totals are never alone!
          sliceSize = remaining.length - 2;
        }

        const pageItems = remaining.slice(0, sliceSize);
        remaining = remaining.slice(sliceSize);

        pages.push({
          pageNumber: pages.length + 1,
          totalPages: 0,
          items: pageItems,
          startIndex: currentIndex,
          isLastPage: false,
          showTotals: false,
        });
        currentIndex += sliceSize;
      }
    }
  }

  // Update totalPages on all pages
  const total = pages.length;
  pages.forEach((p) => {
    p.totalPages = total;
  });

  return pages;
}
