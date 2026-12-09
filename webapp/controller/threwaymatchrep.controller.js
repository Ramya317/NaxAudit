sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/FilterOperator",
    "sap/ui/model/Sorter",
    "sap/ui/core/format/DateFormat",
    "sap/m/MessageBox",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library"
], function (Controller, JSONModel, Filter, FilterOperator, Sorter, DateFormat, MessageBox, Spreadsheet, exportLibrary) {
    "use strict";

    var PAGE_SIZE = 25;
    var ODATA_MODEL = "sodModel";   // model name from manifest.json

    return Controller.extend("naxverity.controller.threwaymatchrep", {

        onInit: function () {
            // JSON model used by the table: rows="{matchModel>/items}"
            this.getView().setModel(new JSONModel({ items: [], total: 0 }), "matchModel");

            this._iSkip = 0;
            this._iTotal = 0;
            this._bLoading = false;
            this._oSorter = new Sorter("AgingDays", true);   // $orderby=AgingDays desc

            // service date format: dd.MM.yyyy
            this._oDateFmt = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy" });
            this._oDisplayFmt = DateFormat.getDateInstance({ pattern: "dd.MM.yyyy", UTC: true });

            // Load KPI tiles
            this._loadThreeWayMatchKPIs();
            // this._loadPoMatch();
            this._loadExceptionReasonChart();

            // load table data once the service metadata is ready
            var oModel = this._getODataModel();
            if (oModel) {
                oModel.metadataLoaded().then(function () {
                    this._loadMatchItems(true);
                }.bind(this));
            } else {
                MessageBox.error("OData model '" + ODATA_MODEL + "' not found. Check manifest.json.");
            }
        },

        _loadThreeWayMatchKPIs: function () {

            var oModel = this._getODataModel();
            var oView = this.getView();

            if (!oModel) {
                MessageBox.error(
                    "OData model '" + ODATA_MODEL + "' not found."
                );
                return;
            }

            // Initialize KPI JSON Model
            var oKpiModel = new JSONModel({
                TotalItems: 0,
                MatchedItems: 0,
                PendingItems: 0,
                ExceptionItems: 0,
                BlockedValue: "0.00"
            });

            oView.setModel(oKpiModel, "kpiModel");

            // Read KPI data from backend
            oModel.read("/threewaymatchkpiSet", {

                success: function (oData) {

                    var oKpiData = (oData.results && oData.results.length > 0) ?
                        oData.results[0] : {};

                    // Update all five KPI values
                    oKpiModel.setData({
                        TotalItems: Number(oKpiData.TotalItems) || 0,
                        MatchedItems: Number(oKpiData.MatchedItems) || 0,
                        PendingItems: Number(oKpiData.PendingItems) || 0,
                        ExceptionItems: Number(oKpiData.ExceptionItems) || 0,
                        BlockedValue: oKpiData.BlockedValue || "0.00"
                    });
                    // Update three-way match donut chart
                    this._loadPoMatch(oKpiData);
                }.bind(this),

                error: function (oError) {

                    console.error("Three-Way Match KPI Error:", oError);

                    MessageBox.error(
                        "Unable to load Three-Way Match KPI data."
                    );
                }
            });
        },


        _getODataModel: function () {
            return this.getOwnerComponent().getModel(ODATA_MODEL);
        },

        /* ---------------- CHARTS (static for now) ---------------- */
        // Load the three-way match donut chart with KPI data
        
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
                oItem.label = oItem.status + " (" +
                    oItem.count + " | " +
                    oItem.percentage.toFixed(1) + "%)";
            });

            this.getView().setModel(
                new JSONModel({ items: aItems }),
                "poMatchModel"
            );

            var oChart = this.byId("poMatchChart");

            if (oChart) {
                oChart.setVizProperties({
                    title: {
                        visible: false
                    },
                    legend: {
                        visible: true
                    },
                    legendGroup: {
                        layout: {
                            position: "right"
                        }
                    },
                    plotArea: {
                        colorPalette: aItems.map(function (oItem) {
                            return oItem.color;
                        }),
                        dataLabel: {
                            visible: true,
                            type: "percentage"
                        }
                    }
                });
            }
        },
        
        _loadExceptionReasonChart: function () {
            var oModel = this._getODataModel();
            var oView = this.getView();

            // Initialize chart model
            var oExceptionModel = new JSONModel({
                items: []
            });

            oView.setModel(oExceptionModel, "exceptionReasonModel");

            if (!oModel) {
                MessageBox.error("OData model '" + ODATA_MODEL + "' not found.");
                return;
            }

            // Read exception and match status data
            oModel.read("/MatchStatusCountSet", {
                filters: this._getFilters(),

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

                    // Update chart model
                    oExceptionModel.setProperty("/items", aItems);

                    // Configure chart
                    var oChart = this.byId("ThreeWayExceptionChart");

                    if (oChart) {
                        oChart.setVizProperties({
                            title: {
                                visible: false
                            },
                            legend: {
                                visible: false
                            },
                            plotArea: {
                                drawingEffect: "normal",
                                dataLabel: {
                                    visible: true,
                                    formatString: "#,##0.00"
                                }
                            },
                            valueAxis: {
                                title: {
                                    visible: true,
                                    text: "Exception Value (INR)"
                                }
                            },
                            categoryAxis: {
                                title: {
                                    visible: false
                                }
                            }
                        });
                    }

                }.bind(this),

                error: function (oError) {
                    console.error("Match Status Count Error:", oError);
                    MessageBox.error("Unable to load exception chart data.");
                }
            });
        },


        /* ---------------- DATA LOAD ---------------- */

        _getFilters: function (bWithFilters) {
            var oRange = this.byId("drDate");
            var oFrom = (oRange && oRange.getDateValue()) || new Date(2026, 0, 1);
            var oTo = (oRange && oRange.getSecondDateValue()) || new Date(2026, 11, 31);

            var fnVal = function (sId) {
                var oCtrl = this.byId(sId);
                return oCtrl && oCtrl.getValue ? oCtrl.getValue().trim() : "";
            }.bind(this);

            // Without filters: everything empty + default full-year date range
            var mFilters = bWithFilters === false ? {
                CompanyCode: "", Plant: "", Vendor: "", PoNumber: "", Material: "", MatchStatus: "",
                DateFrom: "01.01.2026", DateTo: "31.12.2026"
            } : {
                CompanyCode: fnVal("inpCompanyCode"),
                Plant: fnVal("inpPlant"),              // returns "" if control doesn't exist
                Vendor: fnVal("inpSupplier"),
                PoNumber: fnVal("inpPoNumber"),
                Material: fnVal("inpMaterial"),
                MatchStatus: fnVal("inpMatchStatus"),  // returns "" if control doesn't exist
                DateFrom: this._oDateFmt.format(oFrom),
                DateTo: this._oDateFmt.format(oTo)
            };

            // Send every property (even '') because the service expects them
            var aFilters = Object.keys(mFilters).map(function (sPath) {
                return new Filter(sPath, FilterOperator.EQ, mFilters[sPath]);
            });

            return [new Filter({ filters: aFilters, and: true })];
        },

        _loadMatchItems: function (bReset, bWithFilters) {
            var that = this;
            var oModel = this._getODataModel();
            var oJson = this.getView().getModel("matchModel");
            var oTable = this.byId("matchTable");

            if (!oModel) {
                MessageBox.error("OData model '" + ODATA_MODEL + "' not found. Check manifest.json.");
                return;
            }
            if (this._bLoading) { return; }

            if (bReset) {
                this._iSkip = 0;
                this._iTotal = 0;
                oJson.setProperty("/items", []);
            } else if (this._iSkip >= this._iTotal) {
                return;   // nothing more to load
            }

            this._bLoading = true;
            oTable.setBusy(true);

            oModel.read("/MatchItemSet", {
                // filters: this._getFilters(bWithFilters),
                // sorters: [this._oSorter],
                // urlParameters: {
                //     "$top": PAGE_SIZE,
                //     "$skip": this._iSkip,
                //     "$inlinecount": "allpages"
                // },
                success: function (oData) {
                    var aNew = (oData.results || []).map(that._formatRow.bind(that));
                    var aAll = oJson.getProperty("/items").concat(aNew);

                    that._iTotal = parseInt(oData.__count, 10) || aAll.length;
                    that._iSkip += aNew.length;

                    oJson.setProperty("/items", aAll);
                    oJson.setProperty("/total", that._iTotal);

                    that._bLoading = false;
                    oTable.setBusy(false);
                },
                error: function (oError) {
                    that._bLoading = false;
                    oTable.setBusy(false);
                    var sMsg = "Failed to load data";
                    try { sMsg = JSON.parse(oError.responseText).error.message.value; } catch (e) { /* ignore */ }
                    MessageBox.error(sMsg);
                }
            });
        },

        // converts Date values to text so the Text controls show them nicely
        _formatRow: function (o) {
            var oRow = Object.assign({}, o);
            delete oRow.__metadata;
            if (oRow.PoDate instanceof Date) {
                oRow.PoDate = this._oDisplayFmt.format(oRow.PoDate);
            }
            return oRow;
        },

        /* ---------------- EVENTS ---------------- */

        // Go / Search button of the filter bar
        onFilterSearch: function () {
            this._loadMatchItems(true);              // with filters
            // this._loadMatchItems(true, false);    // without filters
        },

        // view: firstVisibleRowChanged="onFirstVisibleRowChanged"
        onFirstVisibleRowChanged: function (oEvent) {
            var oTable = oEvent.getSource();
            var iFirst = oEvent.getParameter("firstVisibleRow");
            var iLoaded = this.getView().getModel("matchModel").getProperty("/items").length;

            if (iFirst + oTable.getVisibleRowCount() >= iLoaded - 2) {
                this._loadMatchItems(false);
            }
        },

        // view: sort="onMatchSort"  -> server-side sorting ($orderby)
        onMatchSort: function (oEvent) {
            oEvent.preventDefault();
            var oColumn = oEvent.getParameter("column");
            var bDesc = oEvent.getParameter("sortOrder") === "Descending";

            this.byId("matchTable").getColumns().forEach(function (c) { c.setSortOrder("None"); });
            oColumn.setSortOrder(bDesc ? "Descending" : "Ascending");

            this._oSorter = new Sorter(oColumn.getSortProperty(), bDesc);
            this._loadMatchItems(true);
        },

        onMatchRowSelectionChange: function (oEvent) {
            var oTable = oEvent.getSource();
            var iIdx = oTable.getSelectedIndex();
            if (iIdx >= 0) {
                var oRow = oTable.getContextByIndex(iIdx).getObject();
                // do something with oRow
            }
        },
        onExportToExcel: function () {
            var aData = this.getView()
                .getModel("matchModel")
                .getProperty("/items");

            if (!aData || aData.length === 0) {
                MessageBox.warning("No data available to download.");
                return;
            }

            // Get column names dynamically from OData response
            var aProperties = Object.keys(aData[0]).filter(function (sKey) {
                return sKey !== "__metadata";
            });

            var aColumns = aProperties.map(function (sKey) {
                return {
                    label: sKey,
                    property: sKey,
                    type: "string"
                };
            });

            var oSpreadsheet = new Spreadsheet({
                workbook: {
                    columns: aColumns
                },
                dataSource: aData,
                fileName: "Three_Way_Match_Report.xlsx"
            });

            oSpreadsheet.build().finally(function () {
                oSpreadsheet.destroy();
            });
        }
    });
});