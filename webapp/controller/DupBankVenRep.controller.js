
sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/json/JSONModel",
    "sap/m/MessageBox"
], function (
    Controller,
    Filter,
    FilterOperator,
    JSONModel,
    MessageBox
) {
    "use strict";

    return Controller.extend("naxverity.controller.DupBankVenRep", {

        onInit: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' is not available.");
                return;
            }

            this.getView().setModel(oModel);

            var oBankDisModel = new JSONModel({
                TotalVendors: 0,
                VendorsWithDuplicateBankDetails: 0,
                DuplicateBankGroups: 0,
                TotalDuplicateRecords: 0,
                MaxVendorsSharingBankDetail: 0
            });

            this.getView().setModel(oBankDisModel, "BankDisModel");

            // Load all five KPI counts using one common function
            this._loadBankCount("TOTAL", "TotalVendors", "totalVendorsTile");

            this._loadBankCount(
                "DUP_VENDOR",
                "VendorsWithDuplicateBankDetails",
                "duplicateVendorsTile"
            );

            this._loadBankCount(
                "DUP_GROUP",
                "DuplicateBankGroups",
                "_ID_DupBanDetTile8"
            );

            this._loadBankCount(
                "DUP_RECORD",
                "TotalDuplicateRecords",
                "_IDTotDupRecTile9"
            );

            this._loadBankCount(
                "MAX_VENDOR",
                "MaxVendorsSharingBankDetail",
                "_IDMaxVenTile10"
            );
            // Load Top 5 duplicate bank detail groups
            this._loadTop5BankDetails();
            // Load Duplicate Bank Detail Groups by Vendor Frequency
            this._loadBankFrequency();
        },
        
        // Common function to load all five KPI counts
        _loadBankCount: function (sCategory, sProperty, sTileId) {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oBankDisModel = this.getView().getModel("BankDisModel");
            var oTile = this.byId(sTileId);

            if (!oModel) {
                MessageBox.error("OData model is not available.");
                return;
            }

            if (oTile) {
                oTile.setBusy(true);
            }

            var aFilters = [
                new Filter("Vendor", FilterOperator.EQ, "*"),
                new Filter("BankAccount", FilterOperator.EQ, "*"),
                new Filter("BankKey", FilterOperator.EQ, "*"),
                new Filter("BankCountry", FilterOperator.EQ, "*"),
                new Filter("VendorName", FilterOperator.EQ, "*"),
                new Filter("BankDetailsType", FilterOperator.EQ, "*"),
                new Filter("Category", FilterOperator.EQ, sCategory)
            ];

            oModel.read("/DuplicateBankVenDetailsSet/$count", {

                filters: aFilters,

                success: function (oData) {

                    var iCount = parseInt(oData, 10);

                    if (isNaN(iCount)) {
                        iCount = 0;
                    }

                    oBankDisModel.setProperty("/" + sProperty, iCount);

                    console.log(sCategory + " Count:", iCount);

                    if (oTile) {
                        oTile.setBusy(false);
                    }

                },

                error: function (oError) {

                    if (oTile) {
                        oTile.setBusy(false);
                    }

                    console.error(sCategory + " Count Error:", oError);

                    MessageBox.error(
                        "Unable to load " + sCategory + " count."
                    );

                }
            });
        },
        // Load Top 5 Duplicate Bank Detail Groups
        _loadTop5BankDetails: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oVizFrame = this.byId("_IDTop5DupBankDet");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' is not available.");
                return;
            }

            // Create JSONModel inside this method
            var oTop5BankModel = new JSONModel({
                items: []
            });

            this.getView().setModel(oTop5BankModel, "top5BankModel");

            if (oVizFrame) {
                oVizFrame.setBusy(true);
            }

            var aFilters = [
                new Filter("Vendor", FilterOperator.EQ, ""),
                new Filter("BankAccount", FilterOperator.EQ, ""),
                new Filter("BankKey", FilterOperator.EQ, ""),
                new Filter("BankCountry", FilterOperator.EQ, ""),
                new Filter("VendorName", FilterOperator.EQ, ""),
                new Filter("BankDetailsType", FilterOperator.EQ, "")
            ];

            oModel.read("/DupBankTop5Set", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            Label: oItem.Label,
                            VendorCount: parseInt(oItem.VendorCount, 10) || 0,
                            BankCountry: oItem.BankCountry,
                            BankKey: oItem.BankKey,
                            BankAccount: oItem.BankAccount,
                            BankName: oItem.BankName
                        };
                    });

                    oTop5BankModel.setProperty("/items", aItems);
                    // Configure chart properties
                    this._setTop5BankVizProperties();
                    console.log("Top 5 Duplicate Bank Details:", aItems);

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }
                }.bind(this),

                error: function (oError) {

                    console.error("Top 5 Bank Details Error:", oError);

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                    MessageBox.error(
                        "Unable to load Top 5 Duplicate Bank Detail Groups."
                    );
                
                }
            });
        },
        // Configure Top 5 Bank Details Chart
        _setTop5BankVizProperties: function () {

            var oVizFrame = this.byId("_IDTop5DupBankDet");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({
                title: {
                    visible: false
                },
                plotArea: {
                    dataLabel: {
                        visible: true
                    }
                },
                legend: {
                    visible: false
                }
            });
        },
        // Load Duplicate Bank Detail Groups by Vendor Frequency
        _loadBankFrequency: function () {

            var oModel = this.getOwnerComponent().getModel("sodModel");
            var oVizFrame = this.byId("_IDDupBanGrpByVenViz");

            if (!oModel) {
                MessageBox.error("OData model 'sodModel' is not available.");
                return;
            }

            // Create JSONModel inside the related function
            var oBankFrequencyModel = new JSONModel({
                items: []
            });

            this.getView().setModel(
                oBankFrequencyModel,
                "bankFrequencyModel"
            );

            if (oVizFrame) {
                oVizFrame.setBusy(true);
            }

            var aFilters = [
                new Filter("Vendor", FilterOperator.EQ, ""),
                new Filter("BankAccount", FilterOperator.EQ, ""),
                new Filter("BankKey", FilterOperator.EQ, ""),
                new Filter("BankCountry", FilterOperator.EQ, ""),
                new Filter("VendorName", FilterOperator.EQ, ""),
                new Filter("BankDetailsType", FilterOperator.EQ, "")
            ];

            oModel.read("/DupBankFreqSet", {

                filters: aFilters,

                success: function (oData) {

                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            Bucket: oItem.Bucket,
                            NumVendors: parseInt(oItem.NumVendors, 10) || 0,
                            GroupCount: parseInt(oItem.GroupCount, 10) || 0
                        };
                    });

                    oBankFrequencyModel.setProperty("/items", aItems);
                    this._setBankFrequencyVizProperties();
                    console.log("Bank Frequency Data:", aItems);

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                }.bind(this),

                error: function (oError) {

                    console.error("Bank Frequency Error:", oError);

                    if (oVizFrame) {
                        oVizFrame.setBusy(false);
                    }

                    MessageBox.error(
                        "Unable to load Duplicate Bank Detail Groups by Vendor Frequency."
                    );

                }
            });
        },
        // Configure Bank Frequency Chart
    
        _setBankFrequencyVizProperties: function () {

            var oVizFrame = this.byId("_IDDupBanGrpByVenViz");

            if (!oVizFrame) {
                return;
            }

            oVizFrame.setVizProperties({

                title: {
                    visible: false
                },

                legend: {
                    visible: false
                },

                plotArea: {
                    dataLabel: {
                        visible: true
                    }
                },

                valueAxis: {
                    title: {
                        visible: true,
                        text: "Bank Detail Groups"
                    },
                    label: {
                        visible: true,
                
                    }
                },

                categoryAxis: {
                    title: {
                        visible: true,
                        text: "Vendor Frequency"
                    },
                    label: {
                        visible: true,
                        
                    }
                }

            });
        },
        // Navigation of KPI Tiles
        onBankTilePress: function (oEvent) {
            var sCategory = oEvent.getSource().data("category");
            this.getOwnerComponent().getRouter().navTo("DupBanVenKPITileDet", {
                Category: sCategory
            });
        }
    });
});
