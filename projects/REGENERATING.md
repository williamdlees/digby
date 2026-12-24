### To regenerate the files when the backend api changes:

- don't delete any files from projects/digby-swagger-client/\*
- Start the backend on port 5000
- in a directory outside this repo run swagger-codegen (v2.4.x). Usually this directory will be at ../swagger-codegen, relative to the root of this repo.:    
    ```bat
    java -jar swagger-codegen-cli.jar generate -i http://127.0.0.1:5000/api/swagger.json -l typescript-angular -o digby_backend --additional-properties=useHttpClient=true,ngVersion=21.0.0
    ```
  > **Note:** don't rely on `--additional-properties=useRxJS6=true` — the typescript-angular generator *overwrites* that flag itself with `ngVersion.atLeast("6.0.0")`, and its default ngVersion (4.3.0) makes it always false, so services get the legacy `import { Observable } from 'rxjs/Observable'`. Set `ngVersion` to a modern version instead; that drives useRxJS6, HttpClient and the rxjs operator import style automatically.
- cp -r digby_backend/* ../digby/projects/digby-swagger-client
- until it's fixed, in api.module.ts, change line 20 to add <ApiModule>:  
    `public static forRoot(configurationFactory: () => Configuration): ModuleWithProviders<ApiModule> {
- run ng build digby-swagger-client
- run ng-build
