import {ApiEndpoint} from "./ApiEndpoint";
import express from "express";
import * as path from "path";
import * as fs from "fs-jetpack";

export class MetaLicensesEndpoint extends ApiEndpoint<{ error: false, licenses: string }> {

    private static instance = new MetaLicensesEndpoint();
    static get i() { return this.instance; }

    private constructor() { super(); }

    /** Written by "npm run build", so the server needs no license tools. */
    private readonly licensesPath = path.resolve(__dirname, "../../licenses.txt");
    private licenseText: string;

    async handleRequest(req: express.Request, res: express.Response): Promise<void> {
        if (this.licenseText == null) {
            this.licenseText = fs.read(this.licensesPath);
            if (this.licenseText == null) {
                this.sendError(res, "The license list is missing. Run the backend build first.", 503);
                return;
            }
            this.setCache({
                error: false,
                licenses: this.licenseText
            });
        }

        this.sendCache(res);
    }

}
