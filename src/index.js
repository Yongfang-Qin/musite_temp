import React from 'react';
import ReactDOM from 'react-dom';
import ReactRouter from './router/Router';
import registerServiceWorker from './registerServiceWorker';

// Leaflet integration: the app may optionally use Leaflet when the dependency
// is available in the container/image. Avoid static requires here so the dev
// server does not try to resolve Leaflet at build-time when it isn't installed.
// Map-specific setup should be done inside the map component at runtime.
// If you need the full map functionality, install Leaflet inside the container
// or build a production bundle that includes it.

ReactDOM.render(<ReactRouter />, document.getElementById('root'));
registerServiceWorker();


if (!window.location.host.startsWith("www")){
    window.location = window.location.protocol + "//" + "www." + window.location.host + window.location.pathname;
}