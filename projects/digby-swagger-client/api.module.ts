import { NgModule, ModuleWithProviders, SkipSelf, Optional } from '@angular/core';
import { Configuration } from './configuration';
import { HttpClient } from '@angular/common/http';


import { GenomicService } from './api/genomic.service';
import { QtlService } from './api/qtl.service';
import { QtlPairingService } from './api/qtlPairing.service';
import { QtlRegionService } from './api/qtlRegion.service';
import { QtlSummaryService } from './api/qtlSummary.service';
import { RefbookService } from './api/refbook.service';
import { RefbookSunburstService } from './api/refbookSunburst.service';
import { RefbookTreeService } from './api/refbookTree.service';
import { ReportsService } from './api/reports.service';
import { RepseqService } from './api/repseq.service';
import { SystemService } from './api/system.service';

@NgModule({
  imports:      [],
  declarations: [],
  exports:      [],
  providers: [
    GenomicService,
    QtlService,
    QtlPairingService,
    QtlRegionService,
    QtlSummaryService,
    RefbookService,
    RefbookSunburstService,
    RefbookTreeService,
    ReportsService,
    RepseqService,
    SystemService ]
})
export class ApiModule {
    public static forRoot(configurationFactory: () => Configuration): ModuleWithProviders<ApiModule> {
        return {
            ngModule: ApiModule,
            providers: [ { provide: Configuration, useFactory: configurationFactory } ]
        };
    }

    constructor( @Optional() @SkipSelf() parentModule: ApiModule,
                 @Optional() http: HttpClient) {
        if (parentModule) {
            throw new Error('ApiModule is already loaded. Import in your base AppModule only.');
        }
        if (!http) {
            throw new Error('You need to import the HttpClientModule in your AppModule! \n' +
            'See also https://github.com/angular/angular/issues/20575');
        }
    }
}
