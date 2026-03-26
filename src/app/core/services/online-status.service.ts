import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, fromEvent, merge, of } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class OnlineStatusService {
  private onlineSubject: BehaviorSubject<boolean>;
  public isOnline$: Observable<boolean>;

  constructor() {
    this.onlineSubject = new BehaviorSubject<boolean>(navigator.onLine);
    
    this.isOnline$ = merge(
      of(navigator.onLine),
      fromEvent(window, 'online').pipe(map(() => true)),
      fromEvent(window, 'offline').pipe(map(() => false))
    );

    this.isOnline$.subscribe(status => {
      this.onlineSubject.next(status);
    });
  }

  get isOnline(): boolean {
    return this.onlineSubject.value;
  }
}
