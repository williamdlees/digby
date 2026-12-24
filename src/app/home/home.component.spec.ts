import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RepseqService } from 'projects/digby-swagger-client';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SysConfig } from '../auth/sysconfig.model';
import { GeneTableSelectorService } from '../gene-table-selector/gene-table-selector.service';
import { HomeComponent } from './home.component';
import { SiteSearchService } from './site-search.service';
import { WordpressService } from './wordpress.service';

describe('home page', () => {
  let config = new BehaviorSubject(new SysConfig(false, '', '', ''));
  const wordpress = { sysConfig: config, feedCategories: vi.fn(), fetchPosts: vi.fn(), fetchTopics: vi.fn() };
  const repseq = {
    repseqGetSpeciesApi: vi.fn(), repseqGetDataSetApi: vi.fn(), repseqGetVdjBasesStatsApi: vi.fn(),
  };
  const search = { search: vi.fn() };
  let component: HomeComponent;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    config = new BehaviorSubject(new SysConfig(false, '', '', ''));
    wordpress.sysConfig = config;
    wordpress.feedCategories.mockReturnValue({ news: '1', help: '2' });
    wordpress.fetchPosts.mockReturnValue(of({ posts: [{ categories: [1, 3] }], totalPages: 2 }));
    wordpress.fetchTopics.mockReturnValue(of([{ id: 3, name: 'Research' }]));
    repseq.repseqGetSpeciesApi.mockReturnValue(of(['Human', 'Mouse']));
    repseq.repseqGetDataSetApi.mockReturnValue(of([{ dataset: 'IGH' }, { dataset: 'IGK' }]));
    repseq.repseqGetVdjBasesStatsApi.mockReturnValue(of({
      total_species: 2, annotated_repertoires: 15, annotated_genomic_loci: 8,
    }));
    search.search.mockReturnValue(of([{ title: 'Result' }]));
    TestBed.configureTestingModule({ providers: [
      provideRouter([]),
      GeneTableSelectorService, { provide: WordpressService, useValue: wordpress },
      { provide: AuthService, useValue: {} }, { provide: RepseqService, useValue: repseq },
      { provide: SiteSearchService, useValue: search },
    ] });
    component = new HomeComponent(TestBed.inject(WordpressService), TestBed.inject(AuthService),
      TestBed.inject(RepseqService), TestBed.inject(SiteSearchService), TestBed.inject(GeneTableSelectorService));
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('initializes news topics and debounces filtered searches', () => {
    component.ngOnInit();
    config.next(new SysConfig(false, '', '', 'https://example.test'));
    expect(wordpress.fetchPosts).toHaveBeenCalledWith('1,2', '', 1);
    expect(component.topics.map(topic => topic.label)).toEqual(['All', 'News', 'Help', 'Research']);
    expect(component.postTopic(component.posts[0])).toBe('Research');
    component.goToPage(2);
    component.searchPosts(' allele ');
    vi.advanceTimersByTime(300);
    expect(wordpress.fetchPosts).toHaveBeenLastCalledWith('1,2', 'allele', 1);
    component.selectTopic('2');
    expect(wordpress.fetchPosts).toHaveBeenLastCalledWith('2', 'allele', 1);
  });

  it('distinguishes an empty results page from a server error', () => {
    wordpress.fetchPosts.mockReturnValueOnce(throwError(() => ({ status: 400 })))
      .mockReturnValueOnce(throwError(() => ({ status: 500 })));
    component.loadPosts();
    expect(component.posts).toEqual([]);
    expect(component.errorPosts).toBeNull();
    component.loadPosts();
    expect(component.errorPosts).toEqual({ status: 500 });
    expect(component.loadingPosts).toBe(false);
  });

  it('loads database statistics for the home page', () => {
    component.ngOnInit();
    expect(repseq.repseqGetVdjBasesStatsApi).toHaveBeenCalledOnce();
    expect(component.stats()).toEqual({
      total_species: 2, annotated_repertoires: 15, annotated_genomic_loci: 8,
    });
    expect(component.statsLoading()).toBe(false);
  });

  it('renders the statistics above the prompt and places the prompt directly above the question cards', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const questions = fixture.nativeElement.querySelector('.questions');
    const stats = questions.querySelector('.home-stats');
    const heading = questions.querySelector('#questions-heading');
    const grid = questions.querySelector('.q-grid');

    expect(Array.from(stats.querySelectorAll('strong'), (value: HTMLElement) => value.textContent.trim()))
      .toEqual(['2', '15', '8']);
    expect(questions.firstElementChild).toBe(stats);
    expect(heading.nextElementSibling).toBe(grid);
  });

  it('shows an error state when database statistics cannot be loaded', () => {
    repseq.repseqGetVdjBasesStatsApi.mockReturnValueOnce(throwError(() => new Error('statistics unavailable')));
    component.ngOnInit();
    expect(component.stats()).toBeNull();
    expect(component.statsLoading()).toBe(false);
    expect(component.statsError()).toBe(true);
  });

  it('loads download choices once and searches using the selected species', () => {
    component.ngOnInit();
    component.openDownloads(true);
    component.openDownloads(true);
    expect(repseq.repseqGetSpeciesApi).toHaveBeenCalledOnce();
    expect(component.dlSpecies).toBe('Human');
    expect(component.dlDataset).toBe('IGH');
    component.selectDownloadSpecies('Mouse');
    expect(repseq.repseqGetDataSetApi).toHaveBeenLastCalledWith('Mouse');
    component.searchSite(' IGHV ');
    vi.advanceTimersByTime(300);
    expect(search.search).toHaveBeenCalledWith('IGHV', 'Human');
    expect(component.siteResults).toEqual([{ title: 'Result' }]);
    component.clearSiteSearch();
    vi.advanceTimersByTime(300);
    expect(search.search).toHaveBeenLastCalledWith('', 'Human');
  });
});
