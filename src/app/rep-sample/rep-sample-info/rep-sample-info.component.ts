import {Component, OnInit, ViewEncapsulation, Input, ChangeDetectionStrategy} from '@angular/core';
import { NgbActiveModal, NgbModal } from '@ng-bootstrap/ng-bootstrap';
import {retryWithBackoff} from '../../shared/retry_with_backoff';
import {catchError, finalize} from 'rxjs/operators';
import { RepseqService } from 'projects/digby-swagger-client';
import { columnInfo } from '../rep-sample-panel/rep-sample-panel-cols';

import { MatTooltip } from '@angular/material/tooltip';

@Component({
    selector: 'app-sample-rep-info',
    templateUrl: './rep-sample-info.component.html',
    styleUrls: ['./rep-sample-info.component.css'],
    encapsulation: ViewEncapsulation.None, // needed for css styling
    standalone: true,
    changeDetection: ChangeDetectionStrategy.Eager,
    imports: [MatTooltip]
})
export class RepSampleInfoComponent implements OnInit {
  @Input() sampleName; // note that NgbModal does not support input signals
  @Input() species;
  @Input() dataset;
  loading = false;
  error = null;
  sampleInfo = null;
  allColumns = columnInfo;

  constructor(public activeModal: NgbActiveModal,
              private modalService: NgbModal,
              private repseqService: RepseqService) { }

  ngOnInit(): void {
    this.loading = true;
    this.error = null;

    this.repseqService.repseqGetSampleInfoApi(this.species, this.dataset, this.sampleName).pipe(
      retryWithBackoff(),
      catchError(error => {
        this.error = error;
        return([]);
      }),
      finalize(() => {
        this.loading = false;
      })
    )
    .subscribe((sampleInfo) => {
      this.sampleInfo = sampleInfo;
    });
  }
}
