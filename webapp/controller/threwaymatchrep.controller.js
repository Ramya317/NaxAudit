sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox",
    "sap/m/MessageToast"
], function (Controller, JSONModel, Filter, FilterOperator, DateFormat, MessageBox, MessageToast) {
    "use strict";

    var ODATA_MODEL = "sodModel";   // model name from manifest.json

    var KPI_TILE_IDS = [
        "totalPOItemsTile",
        "fullyMatchedTile",
        "pendingMatchTile",
        "exceptionsTile",
        "blockedInvoicesTile"
    ];

    return Controller.extend("naxverity.controller.threwaymatchrep", {

        /* ================= LIFECYCLE ================= */

        onInit: function () {
            var oModel = this._getODataModel();

            if (!oModel) {
                MessageBox.error("OData model '" + ODATA_MODEL + "' not found. Check manifest.json.");
                return;
            }

            // SmartTable binds to the view's default model
            this.getView().setModel(oModel);

            // service date format: dd.MM.yyyy
            this._oDateFmt = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy" });

            // Initial JSON models (so bindings don't fail before data arrives)
            this.getView().setModel(new JSONModel({
                TotalItems: 0, MatchedItems: 0, PendingItems: 0, ExceptionItems: 0, BlockedValue: "0.00"
            }), "kpiModel");
            this.getView().setModel(new JSONModel({ items: [] }), "poMatchModel");
            this.getView().setModel(new JSONModel({ items: [] }), "exceptionReasonModel");

            // KPI tiles + donut chart, and exception chart
            this._loadThreeWayMatchKPIs();
            this._loadExceptionReasonChart();

            // NOTE: the SmartTable binds itself (enableAutoBinding="true"),
            // so there is no manual rebindTable() call here.
        },

        /* ================= HELPERS ================= */

        _getODataModel: function () {
            return this.getOwnerComponent().getModel(ODATA_MODEL);
        },

        // Busy state for any control by id
        _setBusy: function (sControlId, bBusy) {
            var oControl = this.byId(sControlId);
            if (oControl) {
                oControl.setBusy(bBusy);
            }
        },

        _setKpiBusy: function (bBusy) {
            KPI_TILE_IDS.forEach(function (sId) {
                this._setBusy(sId, bBusy);
            }.bind(this));
        },

        _getFieldValue: function (sId) {
            var oCtrl = this.byId(sId);
            return oCtrl && oCtrl.getValue ? oCtrl.getValue().trim() : "";
        },

        // Builds the filter set. Every property is sent (even "") because the service expects them.
        _getFilters: function () {
            var mFilters = {
                CompanyCode: this._getFieldValue("inpCompanyCode"),
                Plant: "",
                Vendor: this._getFieldValue("inpSupplier"),
                PoNumber: this._getFieldValue("inpPoNumber"),
                Material: this._getFieldValue("inpMaterial"),
                MatchStatus: "",
                DateFrom: "01.01.2026",
                DateTo: "31.12.2026"
            };

            var aFilters = Object.keys(mFilters).map(function (sPath) {
                return new Filter(sPath, FilterOperator.EQ, mFilters[sPath]);
            });

            return [new Filter({ filters: aFilters, and: true })];
        },

        // Selected rows of the grid table inside the SmartTable
        _getSelectedRows: function () {
            var oTable = this.byId("matchSmartTable").getTable();

            return oTable.getSelectedIndices().map(function (iIndex) {
                var oContext = oTable.getContextByIndex(iIndex);
                return oContext ? oContext.getObject() : null;
            }).filter(Boolean);
        },

        _requireSelection: function () {
            var aRows = this._getSelectedRows();
            if (!aRows.length) {
                MessageBox.information("Please select at least one row.");
            }
            return aRows;
        },

        /* ================= KPI TILES + DONUT ================= */

        _loadThreeWayMatchKPIs: function () {
            var oModel = this._getODataModel();
            var oKpiModel = this.getView().getModel("kpiModel");

            if (!oModel) {
                return;
            }

            // busy: all KPI tiles + donut chart (it is fed by the same call)
            this._setKpiBusy(true);
            this._setBusy("poMatchChart", true);

            oModel.read("/threewaymatchkpiSet", {

                success: function (oData) {
                    var oKpiData = (oData.results && oData.results.length > 0) ? oData.results[0] : {};

                    oKpiModel.setData({
                        TotalItems: Number(oKpiData.TotalItems) || 0,
                        MatchedItems: Number(oKpiData.MatchedItems) || 0,
                        PendingItems: Number(oKpiData.PendingItems) || 0,
                        ExceptionItems: Number(oKpiData.ExceptionItems) || 0,
                        BlockedValue: oKpiData.BlockedValue || "0.00"
                    });

                    this._loadPoMatch(oKpiData);

                    this._setKpiBusy(false);
                    this._setBusy("poMatchChart", false);
                }.bind(this),

                error: function (oError) {
                    console.error("Three-Way Match KPI Error:", oError);

                    this._setKpiBusy(false);
                    this._setBusy("poMatchChart", false);

                    MessageBox.error("Unable to load Three-Way Match KPI data.");
                }.bind(this)
            });
        },

        _loadPoMatch: function (oKpiData) {
            oKpiData = oKpiData || {};

            var aItems = [
                {
                    status: "Matched",
                    count: Number(oKpiData.MatchedItems) || 0,
                    percentage: Number(oKpiData.MatchedPct) || 0,
                    color: "#2e9e3e"
                },
                {
                    status: "Pending Match",
                    count: Number(oKpiData.PendingItems) || 0,
                    percentage: Number(oKpiData.PendingPct) || 0,
                    color: "#fbc02d"
                },
                {
                    status: "Exceptions",
                    count: Number(oKpiData.ExceptionItems) || 0,
                    percentage: Number(oKpiData.ExceptionPct) || 0,
                    color: "#e5534b"
                }
            ];

            aItems.forEach(function (oItem) {
                oItem.label = oItem.status + " (" + oItem.count + " | " + oItem.percentage.toFixed(1) + "%)";
            });

            this.getView().getModel("poMatchModel").setProperty("/items", aItems);

            var oChart = this.byId("poMatchChart");
            if (oChart) {
                oChart.setVizProperties({
                    title: { visible: false },
                    legend: { visible: true },
                    legendGroup: { layout: { position: "right" } },
                    plotArea: {
                        colorPalette: aItems.map(function (oItem) { return oItem.color; }),
                        dataLabel: { visible: true, type: "percentage" }
                    }
                });
            }
        },

        /* ================= EXCEPTION CHART ================= */

        _loadExceptionReasonChart: function () {
            var oModel = this._getODataModel();
            var oExceptionModel = this.getView().getModel("exceptionReasonModel");

            if (!oModel) {
                return;
            }

            this._setBusy("ThreeWayExceptionChart", true);

            oModel.read("/MatchStatusCountSet", {
                success: function (oData) {
                    var aItems = (oData.results || []).map(function (oItem) {
                        return {
                            reason: oItem.MatchStatus,
                            value: Number(oItem.ExceptionValue) || 0,
                            count: Number(oItem.ItemCount) || 0,
                            statusGroup: oItem.StatusGroup,
                            currency: oItem.Currency
                        };
                    });

                    oExceptionModel.setProperty("/items", aItems);

                    var oChart = this.byId("ThreeWayExceptionChart");
                    if (oChart) {
                        oChart.setVizProperties({
                            title: { visible: false },
                            legend: { visible: false },
                            plotArea: {
                                drawingEffect: "normal",
                                dataLabel: { visible: true, formatString: "#,##0.00" }
                            },
                            valueAxis: { title: { visible: true, text: "Exception Value (INR)" } },
                            categoryAxis: { title: { visible: false } }
                        });
                    }

                    this._setBusy("ThreeWayExceptionChart", false);
                }.bind(this),

                error: function (oError) {
                    console.error("Match Status Count Error:", oError);
                    this._setBusy("ThreeWayExceptionChart", false);
                    MessageBox.error("Unable to load exception chart data.");
                }.bind(this)
            });
        },
        
        /* ================= SMART TABLE ================= */

        onSmartTableInit: function (oEvent) {
            var oTable = oEvent.getSource().getTable();

            if (oTable) {
                oTable.setSelectionMode("MultiToggle");
                oTable.setSelectionBehavior("RowSelector");
                oTable.setEnableSelectAll(true);
            }
        },

        onBeforeRebindTable: function (oEvent) {

            var oBindingParams = oEvent.getParameter("bindingParams");

            // Apply the filter values
            oBindingParams.filters = this._getFilters();

            // Show busy indicator
            this._setBusy("matchSmartTable", true);

            this._updateToolbarButtons(0);

            // Handle OData response
            oBindingParams.events = oBindingParams.events || {};

            oBindingParams.events.dataReceived = function (oEvent) {

                this._setBusy("matchSmartTable", false);

                var oData = oEvent.getParameter("data");
                var oError = oEvent.getParameter("error");

                if (oError) {
                    console.error("Match SmartTable loading error:", oError);
                    MessageBox.error("Unable to load PO-GR-Invoice details.");
                } else if (oData) {
                    console.log("Match SmartTable data loaded:", oData);
                }

            }.bind(this);
        },

        onDataReceived: function (oEvent) {
            this._setBusy("matchSmartTable", false);
        },

        onFilterSearch: function () {
            this.byId("matchSmartTable").rebindTable();
            this._loadExceptionReasonChart();
        },

        onMatchRowSelectionChange: function (oEvent) {
            var iCount = oEvent.getSource().getSelectedIndices().length;
            this._updateToolbarButtons(iCount);
        },

        _updateToolbarButtons: function (iSelected) {
            ["btnViewPO", "btnViewGR", "btnViewInvoice", "btnReleaseBlock"].forEach(function (sId) {
                var oBtn = this.byId(sId);
                if (oBtn) {
                    oBtn.setEnabled(iSelected > 0);
                }
            }.bind(this));
        },

        /* ================= TOOLBAR ACTIONS ================= */

        onViewPO: function () {
            var aRows = this._requireSelection();
            if (aRows.length) {
                // e.g. navigate to PO aRows[0].PoNumber
                MessageToast.show("View PO: " + aRows[0].PoNumber);
            }
        },

        onViewGR: function () {
            var aRows = this._requireSelection();
            if (aRows.length) {
                MessageToast.show("View GR for PO: " + aRows[0].PoNumber);
            }
        },

        onViewInvoice: function () {
            var aRows = this._requireSelection();
            if (aRows.length) {
                MessageToast.show("View Invoice for PO: " + aRows[0].PoNumber);
            }
        },

        onReleaseBlock: function () {
            var aRows = this._requireSelection();
            if (!aRows.length) {
                return;
            }

            MessageBox.confirm("Release payment block for " + aRows.length + " selected item(s)?", {
                onClose: function (sAction) {
                    if (sAction === MessageBox.Action.OK) {
                        // TODO: call backend (create/function import) with aRows
                        MessageToast.show("Release block requested for " + aRows.length + " item(s)");
                    }
                }
            });
        },
        
        onPoNumberPress: function (oEvent) {
            var sPoNumber = oEvent.getSource()
                .getBindingContext()
                .getProperty("PoNumber");

            if (!sap.ushell || !sap.ushell.Container) {
                MessageBox.warning(
                    "Navigation to ME23N is available only inside Fiori Launchpad."
                );
                return;
            }

            sap.ushell.Container.getServiceAsync("CrossApplicationNavigation")
                .then(function (oNavService) {
                    oNavService.toExternal({
                        target: {
                            semanticObject: "PurchaseOrder",
                            action: "display"
                        },
                        params: {
                            PurchaseOrder: sPoNumber
                        }
                    });
                })
                .catch(function (oError) {
                    console.error("ME23N navigation failed:", oError);
                    MessageBox.error("Unable to navigate to Display Purchase Order.");
                });
        },
        /* ================= VALUE HELP (placeholders) ================= */

        onCompanyCodeVH: function () { MessageToast.show("Company Code value help not implemented yet"); },
        onPOValueHelp: function () { MessageToast.show("PO Number value help not implemented yet"); },
        onMaterialValueHelp: function () { MessageToast.show("Material value help not implemented yet"); },
        onSupplierValueHelp: function () { MessageToast.show("Supplier value help not implemented yet"); },
        

    });
});