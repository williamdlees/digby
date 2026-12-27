import { Component, ElementRef, Input, ViewChild, OnChanges, OnInit, SimpleChanges, ChangeDetectionStrategy } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { catchError } from 'rxjs/operators';
import { EMPTY } from 'rxjs';

import { RefbookService } from '../../../../projects/digby-swagger-client/api/refbook.service';
import { retryWithBackoff } from '../../shared/retry_with_backoff';
import { SpeciesGeneSelection, sourcesParam, allelesParam } from '../../shared/models/species-gene-selection.model';
import { DashDrillService } from '../dash-drill.service';
import { CodonVariability, Region, V_REGIONS, variability } from './alignment-variability';

@Component({
  selector: 'app-dash-refbook-alignment',
  templateUrl: './dash-refbook-alignment.component.html',
  styleUrls: ['./dash-refbook-alignment.component.css'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.Eager,
  imports: [FormsModule],
})
export class DashRefbookAlignmentComponent implements OnInit, OnChanges {
  @Input() selection: SpeciesGeneSelection;

  isFetching = false;
  error: string | null = null;
  alignment = '';
  segment = '';
  codonWrap = 20;
  legend: { label: string; name: string }[] = [];
  /** The alignment by line; a line that starts with a name gets that name as a link. */
  rows: { name?: string; full?: string; rest: string; ruler?: { text: string; codon?: number }[] }[] = [];
  /** Box over the codon column a bar click jumped to, in the alignment's own coordinates. */
  mark: { left: number; top: number; width: number; height: number } | null = null;
  @ViewChild('alignText') alignText?: ElementRef<HTMLPreElement>;
  showLegend = false;
  /** Summary drawn above the alignment: how many alleles differ at each codon, and in which IMGT region. */
  profile: { codons: CodonVariability[]; alleles: number } = { codons: [], alleles: 0 };
  regions: (Region & { len: number; nt: number; aa: number })[] = [];
  reference = '';
  readonly barHeight = 40;

  readonly wrapOptions = [10, 15, 20, 30, 40];

  constructor(private refbookService: RefbookService, readonly drill: DashDrillService) {}

  ngOnInit() {
    this.fetchData();
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['selection'] && !changes['selection'].firstChange) {
      this.fetchData();
    }
  }

  onWrapChange() {
    this.fetchData();
  }

  copyToClipboard() {
    navigator.clipboard?.writeText(this.alignment);
  }

  download() {
    const name = `${this.selection.species}_${this.selection.asc}_alignment.txt`.replace(/[^\w.-]/g, '_');
    const url = URL.createObjectURL(new Blob([this.alignment], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
  }

  private summarise(segment: string) {
    this.profile = variability(this.alignment);
    this.reference = this.rows.find(r => r.full)?.full ?? '';
    const n = this.profile.codons.length;
    // the regions are IMGT V numbering; D and J alignments get the bars alone
    this.regions = segment === 'V' ? V_REGIONS.filter(r => r.start <= n).map(r => {
      const end = Math.min(r.end, n);
      const inside = this.profile.codons.slice(r.start - 1, end);
      return { ...r, end, len: end - r.start + 1, nt: inside.filter(c => c.nt).length, aa: inside.filter(c => c.aa).length };
    }) : [];
  }

  /** Scroll the alignment to a codon and box its column for the block it is in. */
  jumpTo(codon: number) {
    const pre = this.alignText?.nativeElement;
    const no = pre?.querySelector<HTMLElement>(`[data-codon="${codon}"]`);
    if (!pre || !no) {
      return;
    }
    // the ruler number starts one character into its codon, which is three characters wide
    const ch = no.offsetWidth / (no.textContent?.length || 1);
    const next = [...pre.querySelectorAll<HTMLElement>('[data-codon]')].find(e => e.offsetTop > no.offsetTop);
    const bottom = next ? next.offsetTop - ch : pre.scrollHeight;
    this.mark = { left: no.offsetLeft - ch, top: no.offsetTop, width: 3 * ch, height: bottom - no.offsetTop };
    // the alignment scrolls inside its own box: bring the block's ruler to its top, and sideways only
    // as far as needed, so the allele names stay in view when the codon already is
    const right = no.offsetLeft + 3 * ch;
    pre.scrollTo({
      top: no.offsetTop - ch,
      left: right > pre.scrollLeft + pre.clientWidth ? right - pre.clientWidth + 2 * ch : pre.scrollLeft,
    });
    pre.scrollIntoView({ block: 'nearest' });
  }

  regionOf(codon: number): string {
    const r = this.regions.find(x => codon >= x.start && codon <= x.end);
    return r ? ` (${r.name})` : '';
  }

  barY(count: number): number {
    return this.barHeight * (1 - count / this.profile.alleles);
  }

  private fetchData() {
    if (!this.selection?.species || !this.selection?.chain || !this.selection?.asc) {
      this.isFetching = false;
      this.alignment = '';
      return;
    }

    this.isFetching = true;
    this.error = null;

    this.refbookService
      .refbookGetAscAlignment(this.selection.species, this.selection.chain, this.selection.asc,
                              this.codonWrap, allelesParam(this.selection),
                              sourcesParam(this.selection))
      .pipe(
        retryWithBackoff(),
        catchError(err => {
          this.error = err?.error?.message ?? err?.message ?? 'Could not load the alignment';
          this.isFetching = false;
          this.alignment = '';
          this.rows = [];
          return EMPTY;
        })
      )
      .subscribe((data: { alignment: string; segment: string; legend: Record<string, string> }) => {
        this.isFetching = false;
        this.alignment = data.alignment;
        this.segment = data.segment;
        this.legend = Object.entries(data.legend ?? {}).map(([label, name]) => ({ label, name }));
        // ruler and translation lines start with spaces; allele lines start with the (maybe shortened) name
        this.rows = data.alignment.split('\n').map(line => {
          const m = /^(\S+)(.*)$/.exec(line);
          if (m) {
            return { name: m[1], full: data.legend?.[m[1]] ?? m[1], rest: m[2] };
          }
          // the codon-number ruler: each number gets its own span so a bar click can find it
          const ruler = /^\s+\d[\d\s]*$/.test(line)
            ? line.match(/\d+|\D+/g).map(text => /\d/.test(text) ? { text, codon: +text } : { text })
            : undefined;
          return { rest: line, ruler };
        });
        this.mark = null;
        this.summarise(data.segment);
      });
  }
}
