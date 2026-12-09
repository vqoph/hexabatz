import { Module } from '@nestjs/common';
import { DocumentEventsStreamPort } from '@/app/document/ports/document-events-stream.port';
import { EventEmitterDocumentEventsStream } from './event-emitter-document-events-stream';

@Module({
  providers: [{ provide: DocumentEventsStreamPort, useClass: EventEmitterDocumentEventsStream }],
  exports: [DocumentEventsStreamPort],
})
export class EventsModule {}
