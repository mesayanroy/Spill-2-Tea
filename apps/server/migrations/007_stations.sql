-- What the television, the speakers and the gramophone are tuned to.
alter table object_state add column station text not null default '';
